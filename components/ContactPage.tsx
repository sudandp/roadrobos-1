import React, { useState, useEffect } from 'react';
import { MailIcon, PhoneIncomingIcon, OfficeBuildingIcon, CheckCircleIcon } from './icons/Icons';
import Card from './Card';
import { supabase } from '../src/supabaseClient';

interface ContactPageProps {
    contactEmail: string;
    contactPhone: string;
}

const ContactPage: React.FC<ContactPageProps> = ({ contactEmail, contactPhone }) => {
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        city: '',
        message: '',
    });
    const [errors, setErrors] = useState<{ [key: string]: string }>({});
    const [isSubmitted, setIsSubmitted] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const validate = () => {
        const newErrors: { [key: string]: string } = {};
        if (!formData.name.trim()) newErrors.name = 'Full name is required.';
        if (!formData.email || !/\S+@\S+\.\S+/.test(formData.email)) newErrors.email = 'A valid email is required.';
        if (!formData.phone || !/^\d{10}$/.test(formData.phone)) newErrors.phone = 'A 10-digit phone number is required.';
        if (!formData.message.trim()) newErrors.message = 'Message cannot be empty.';
        return newErrors;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const validationErrors = validate();
        setErrors(validationErrors);

        if (Object.keys(validationErrors).length === 0) {
            setIsSubmitting(true);
            try {
                // Save enquiry directly to database (bypass Edge Function)
                const { data, error } = await supabase
                    .from('enquiries')
                    .insert({
                        name: formData.name,
                        email: formData.email,
                        phone: formData.phone,
                        message: formData.message,
                        status: 'New'
                    })
                    .select()
                    .single();

                if (error) {
                    console.error('Failed to submit enquiry:', error);
                    throw new Error(error.message);
                }

                console.log('Enquiry submitted successfully:', data);
                setIsSubmitted(true);

                // Reset form
                setFormData({
                    name: '',
                    email: '',
                    phone: '',
                    city: '',
                    message: '',
                });
            } catch (error: any) {
                console.error('Failed to submit enquiry:', error);
                alert('Failed to submit your message. Please try again.');
            } finally {
                setIsSubmitting(false);
            }
        }
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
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
            backgroundImage: "url('https://images.unsplash.com/photo-1558980664-769d59546b3d?q=80&w=1920&auto=format&fit=crop')"
          }}
        />

        {/* Speed Wind Flow Layer */}
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent animate-wind-flow pointer-events-none"></div>

        {/* Dynamic Contrast Overlay: Fades down when text disappears to reveal full bike artwork */}
        <div
          className={`absolute inset-0 bg-gradient-to-t from-black/90 via-black/75 to-black/60 transition-opacity duration-1000 ${
            showHeroText ? 'opacity-100' : 'opacity-20'
          }`}
        />

        {/* Hero Text Content with smooth Fade-out & Float */}
        <div
          className={`container mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10 transition-all duration-700 transform ${
            showHeroText ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto' : 'opacity-0 -translate-y-4 scale-95 pointer-events-none'
          }`}
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/60 backdrop-blur-md text-emerald-400 border border-emerald-400/40 text-xs font-black uppercase tracking-widest mb-4 shadow-lg">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_#34d399]"></span>
            <span className="text-white font-extrabold tracking-wider">24/7 RIDER & FLEET SUPPORT DESK</span>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-heading font-black uppercase tracking-widest text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)] leading-tight">
            Need Help? Get in Touch.
          </h1>

          <p className="mt-4 text-base sm:text-lg md:text-xl text-white font-medium max-w-3xl mx-auto leading-relaxed drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
            Whether you have questions about bike models, tariffs, roadside assistance, or corporate partnerships, our Bangalore team is ready to assist you 24/7.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row justify-center items-center gap-4">
            <a
              href={`tel:${contactPhone}`}
              className="bg-accent-warm hover:bg-[#ff5722] text-white font-bold py-3.5 px-8 rounded-xl text-base shadow-lg hover:shadow-orange-500/25 transition-all transform hover:-translate-y-0.5 active:translate-y-0 flex items-center gap-2"
            >
              <span>📞 Call {contactPhone}</span>
            </a>
            <a
              href="https://wa.me/919844991225"
              target="_blank"
              rel="noopener noreferrer"
              className="border-2 border-white/80 hover:border-white text-white font-semibold py-3.5 px-8 rounded-xl text-base bg-white/10 hover:bg-white/20 backdrop-blur-md transition-all flex items-center gap-2 transform hover:-translate-y-0.5"
            >
              <span>💬 Live WhatsApp Support</span>
            </a>
          </div>
        </div>

        {/* Corner Toggle Pill */}
        <div className="absolute bottom-4 right-4 z-20">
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

            <section className="py-16 md:py-20">
                <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-12 lg:gap-16 items-start">
                        {/* Contact Info */}
                        <div className="space-y-8">
                            <div className="text-center md:text-left">
                                <h2 className="text-2xl font-heading font-extrabold uppercase tracking-widest text-primary">Contact Information</h2>
                                <p className="mt-2 text-gray-600">Reach out to us through any of the following channels.</p>
                            </div>
                            <div className="flex items-start gap-4">
                                <div className="flex-shrink-0 bg-primary/10 rounded-full p-3 mt-1">
                                    <MailIcon className="w-6 h-6 text-primary" />
                                </div>
                                <div>
                                    <h3 className="text-base font-heading font-extrabold uppercase tracking-widest">Email Us</h3>
                                    <p className="text-gray-600">For support, partnerships, or press inquiries.</p>
                                    <a href={`mailto:${contactEmail}`} className="text-primary font-semibold hover:underline">{contactEmail}</a>
                                </div>
                            </div>
                            <div className="flex items-start gap-4">
                                <div className="flex-shrink-0 bg-primary/10 rounded-full p-3 mt-1">
                                    <PhoneIncomingIcon className="w-6 h-6 text-primary" />
                                </div>
                                <div>
                                    <h3 className="text-base font-heading font-extrabold uppercase tracking-widest">Call Us</h3>
                                    <p className="text-gray-600">Our lines are open 24/7 for booking and support.</p>
                                    <a href={`tel:${contactPhone}`} className="text-primary font-semibold hover:underline">{contactPhone}</a>
                                </div>
                            </div>
                            <div className="flex items-start gap-4">
                                <div className="flex-shrink-0 bg-primary/10 rounded-full p-3 mt-1">
                                    <OfficeBuildingIcon className="w-6 h-6 text-primary" />
                                </div>
                                <div>
                                    <h3 className="text-base font-heading font-extrabold uppercase tracking-widest">Our Office</h3>
                                    <p className="text-gray-600">Sebchris Mobility Pvt. Ltd.</p>
                                    <p className="text-gray-600">13 & 14, Horamavu Agara Village,</p>
                                    <p className="text-gray-600">K.R. Puram Hobli, Kalyan Nagar Post,</p>
                                    <p className="text-gray-600">Bengaluru - 560043</p>
                                    <p className="mt-1 text-sm text-gray-500">Opening Hours: Mon-Fri, 9 AM - 6 PM</p>
                                </div>
                            </div>
                        </div>

                        {/* Contact Form */}
                        <Card className="p-0">
                            {isSubmitted ? (
                                <div className="text-center p-8 flex flex-col items-center justify-center min-h-[400px]">
                                    <CheckCircleIcon className="w-16 h-16 text-secondary" />
                                    <h2 className="text-xl font-heading font-extrabold uppercase tracking-widest text-primary mt-4">Thank you!</h2>
                                    <p className="mt-2 text-gray-600">Your message has been sent. Our team will get back to you shortly.</p>
                                </div>
                            ) : (
                                <form onSubmit={handleSubmit} noValidate>
                                    <div className="p-6 border-b border-card">
                                        <h2 className="text-xl font-heading font-extrabold uppercase tracking-widest text-primary">Send us a Message</h2>
                                    </div>
                                    <div className="p-6 space-y-4">
                                        <div>
                                            <label htmlFor="name" className="block text-sm font-medium text-text-body mb-1">Full Name</label>
                                            <input type="text" name="name" id="name" placeholder="John Doe" value={formData.name} onChange={handleChange} className={`w-full p-3 bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-input-focus ${errors.name ? 'border-error' : 'border-input'}`} required aria-invalid={!!errors.name} />
                                            {errors.name && <p className="text-error text-xs mt-1">{errors.name}</p>}
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <label htmlFor="email" className="block text-sm font-medium text-text-body mb-1">Email Address</label>
                                                <input type="email" name="email" id="email" placeholder="you@example.com" value={formData.email} onChange={handleChange} className={`w-full p-3 bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-input-focus ${errors.email ? 'border-error' : 'border-input'}`} required aria-invalid={!!errors.email} />
                                                {errors.email && <p className="text-error text-xs mt-1">{errors.email}</p>}
                                            </div>
                                            <div>
                                                <label htmlFor="phone" className="block text-sm font-medium text-text-body mb-1">Phone Number</label>
                                                <input type="tel" name="phone" id="phone" placeholder="10-digit number" value={formData.phone} onChange={handleChange} className={`w-full p-3 bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-input-focus ${errors.phone ? 'border-error' : 'border-input'}`} required aria-invalid={!!errors.phone} />
                                                {errors.phone && <p className="text-error text-xs mt-1">{errors.phone}</p>}
                                            </div>
                                        </div>
                                        <div>
                                            <label htmlFor="city" className="block text-sm font-medium text-text-body mb-1">Your City (Optional)</label>
                                            <input type="text" name="city" id="city" placeholder="e.g., Bangalore" value={formData.city} onChange={handleChange} className="w-full p-3 bg-white border border-input rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-input-focus" />
                                        </div>
                                        <div>
                                            <label htmlFor="message" className="block text-sm font-medium text-text-body mb-1">Message</label>
                                            <textarea name="message" id="message" rows={5} placeholder="How can we help you today?" value={formData.message} onChange={handleChange} className={`w-full p-3 bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary/50 focus:border-input-focus ${errors.message ? 'border-error' : 'border-input'}`} required aria-invalid={!!errors.message}></textarea>
                                            {errors.message && <p className="text-error text-xs mt-1">{errors.message}</p>}
                                        </div>
                                    </div>
                                    <div className="p-6 bg-gray-50 rounded-b-card">
                                        <button
                                            type="submit"
                                            disabled={isSubmitting}
                                            className="w-full bg-secondary text-white font-bold py-3 rounded-lg hover:bg-opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            {isSubmitting ? 'Sending...' : 'Submit'}
                                        </button>
                                    </div>
                                </form>
                            )}
                        </Card>
                    </div>
                </div>
            </section>
        </div>
    );
};

export default ContactPage;