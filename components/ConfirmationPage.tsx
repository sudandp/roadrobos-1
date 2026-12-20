import React, { useState, useEffect } from 'react';
import { type BookingDetails, type Review, type SiteContent } from '../types';
import { resolveHubLocation, buildHubDirectionsUrl } from '../constants';
import { CheckCircleIcon, StarIcon, DocumentDownloadIcon, LocationMarkerIcon } from './icons/Icons';
import { receiptAmounts } from '../src/utils/bookingReceipt';
import { signInWithGoogle } from '../src/auth';
import { supabase } from '../src/supabaseClient';
import {
    saveGuestBookingRecord,
    saveGuestRiderProfile,
    readGuestBookingRecords,
    upsertUserRiderProfile,
    isCustomerGoogleUser,
    type GuestBookingSummary,
} from '../src/utils/savedRiderProfile';

interface ConfirmationPageProps {
    bookingDetails: BookingDetails;
    onBookAnother: () => void;
    onReviewSubmit: (review: Omit<Review, 'id' | 'status'>) => void;
    contactEmail?: string;
    contactPhone?: string;
    siteContent?: SiteContent;
}

const ConfirmationPage: React.FC<ConfirmationPageProps> = ({ bookingDetails, onBookAnother, onReviewSubmit, contactEmail, contactPhone, siteContent }) => {
    const { bookingId, bike, searchParams, user, transactionId } = bookingDetails;
    const amounts = receiptAmounts(bookingDetails);
    const inr = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const [rating, setRating] = useState(0);
    const [hoverRating, setHoverRating] = useState(0);
    const [reviewText, setReviewText] = useState('');
    const [reviewSubmitted, setReviewSubmitted] = useState(false);
    const [googleEmail, setGoogleEmail] = useState<string | null>(null);
    const [isGoogleLoading, setIsGoogleLoading] = useState(false);
    const [googleError, setGoogleError] = useState('');
    const [guestBookings, setGuestBookings] = useState<GuestBookingSummary[]>([]);

    useEffect(() => {
        saveGuestBookingRecord(bookingDetails);
        if (bookingDetails.user) {
            saveGuestRiderProfile(bookingDetails.user);
        }
        setGuestBookings(readGuestBookingRecords());

        supabase.auth.getUser().then(({ data }) => {
            const authUser = data?.user;
            if (isCustomerGoogleUser(authUser)) {
                setGoogleEmail(authUser!.email || authUser!.user_metadata?.email || 'Connected');
                if (bookingDetails.user) {
                    upsertUserRiderProfile(authUser!.id, bookingDetails.user);
                }
            }
        });
    }, [bookingDetails]);

    const handleGoogleSignUp = async () => {
        setGoogleError('');
        setIsGoogleLoading(true);
        try {
            const res = await signInWithGoogle('/confirmation');
            if (!res.success) {
                setGoogleError(res.error || 'Could not start Google sign-in. Please try again.');
                setIsGoogleLoading(false);
            }
        } catch (err: any) {
            setGoogleError(err?.message || 'Could not start Google sign-in.');
            setIsGoogleLoading(false);
        }
    };

    const handleReviewSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (rating > 0 && reviewText.trim() !== '') {
            onReviewSubmit({
                name: bookingDetails.user.userName,
                rating,
                text: reviewText,
                userId: 'simulated-user-id-' + bookingDetails.user.userName.split(' ')[0],
            });
            setReviewSubmitted(true);
        }
    };

    const formatDate = (dateStr: string, timeStr: string) => {
        if (!dateStr || !timeStr) return 'N/A';
        const date = new Date(`${dateStr}T${timeStr}`);
        return date.toLocaleString('en-US', { month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true });
    };

    const handleStoreClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
        e.preventDefault();
        alert('Coming Soon! Our app is currently under development.');
    };

    const resolvedHub = resolveHubLocation(siteContent, searchParams.pickupLocation || '');

    const handleGetDirections = () => {
        const ua = navigator.userAgent || '';
        const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        const url = buildHubDirectionsUrl(siteContent, searchParams.pickupLocation || '', isIOS);
        window.open(url, '_blank', 'noopener,noreferrer');
    };

    const handleDownloadReceipt = async () => {
        const { downloadBookingReceipt } = await import('../src/utils/bookingReceipt');
        await downloadBookingReceipt(bookingDetails, { email: contactEmail, phone: contactPhone, hubAddress: resolvedHub.address });
    };

    const handleShare = async () => {
        const shareData = {
            title: 'Booking Confirmed! 🏍️',
            text: `Booking Confirmed! 🏍️\nBooking ID: ${bookingId}\nBike: ${bike.name}\nPickup: ${formatDate(searchParams.pickupDate, searchParams.pickupTime)}\nDrop-off: ${formatDate(searchParams.dropDate, searchParams.dropTime)}\n${amounts.due > 0 ? `Amount due at pickup: ${inr(amounts.total)}` : `Amount paid: ${inr(amounts.paid)}`}\n\nRide with RoAd RoBo's!`,
            url: window.location.origin
        };

        try {
            if (navigator.share) {
                await navigator.share(shareData);
            } else {
                await navigator.clipboard.writeText(shareData.text);
                alert('Booking details copied to clipboard!');
            }
        } catch (err) {
            console.error('Error sharing:', err);
        }
    };

    return (
        <div className="bg-accent min-h-screen py-16">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-3xl">
                <div className="bg-white p-8 md:p-12 rounded-xl shadow-lg text-center">
                    <CheckCircleIcon className="w-16 h-16 text-secondary mx-auto" />
                    <h1 className="text-2xl md:text-3xl font-heading font-extrabold uppercase tracking-widest text-primary mt-4">Booking Confirmed!</h1>
                    <p className="text-gray-600 mt-2">Your ride is all set. Thank you for choosing RoAd RoBo’s.</p>

                    <div className="mt-8 text-center border-2 border-dashed border-gray-300 p-4 rounded-lg">
                        <p className="text-sm uppercase tracking-wider text-gray-500">Your Booking ID</p>
                        <p className="text-2xl font-mono font-bold tracking-widest text-primary">{bookingId}</p>
                    </div>

                    <div className="mt-8 text-left border-t pt-6">
                        <h2 className="text-lg font-heading font-extrabold uppercase tracking-widest mb-4">Your Trip Summary</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                            <div>
                                <img src={bike.images[0]} alt={bike.name} className="rounded-lg mb-2 shadow-sm" />
                                <h3 className="font-semibold">{bike.name}</h3>
                                <p className="text-sm text-gray-500">{bike.type} | {bike.specs.cc}</p>
                            </div>
                            <div className="space-y-3">
                                {searchParams.pickupLocation && (
                                    <div className="flex justify-between items-center border-b border-gray-100 pb-2">
                                        <span className="text-sm text-gray-500 font-medium flex items-center gap-1">
                                            <svg className="w-4 h-4 text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                            </svg>
                                            Location
                                        </span>
                                        <div className="text-right">
                                            <span className="text-sm font-semibold text-gray-900 block">{searchParams.pickupLocation}</span>
                                            {resolvedHub.address && (
                                                <span className="text-[11px] text-gray-500 block max-w-[240px] leading-snug mt-0.5">{resolvedHub.address}</span>
                                            )}
                                        </div>
                                    </div>
                                )}
                                <div className="flex justify-between items-center border-b border-gray-100 pb-2">
                                    <span className="text-sm text-gray-500 font-medium">Pickup</span>
                                    <span className="text-sm font-semibold text-gray-900">{formatDate(searchParams.pickupDate, searchParams.pickupTime)}</span>
                                </div>
                                <div className="flex justify-between items-center border-b border-gray-100 pb-2">
                                    <span className="text-sm text-gray-500 font-medium">Drop-off</span>
                                    <span className="text-sm font-semibold text-gray-900">{formatDate(searchParams.dropDate, searchParams.dropTime)}</span>
                                </div>
                                <div className="flex justify-between items-center border-b border-gray-100 pb-2">
                                    <span className="text-sm text-gray-500 font-medium">Rider</span>
                                    <span className="text-sm font-semibold text-gray-900">{user.userName}</span>
                                </div>
                                <div>
                                    <h4 className="text-lg font-bold mt-4 mb-2">Payment Details</h4>
                                    <div className="space-y-1.5 mb-3 pb-3 border-b border-gray-100 text-sm">
                                        <div className="flex justify-between"><span className="text-gray-500">Base rental fare</span><span className="text-gray-900">{inr(amounts.baseFare)}</span></div>
                                        {amounts.weekendSurcharge > 0 && <div className="flex justify-between"><span className="text-gray-500">Weekend surcharge</span><span className="text-gray-900">{inr(amounts.weekendSurcharge)}</span></div>}
                                        {amounts.discount > 0 && <div className="flex justify-between"><span className="text-gray-500">Discount{amounts.offerCode ? ` (${amounts.offerCode})` : ''}</span><span className="text-green-700">- {inr(amounts.discount)}</span></div>}
                                        <div className="flex justify-between"><span className="text-gray-500">Platform fee</span><span className="text-gray-900">{amounts.platformFee > 0 ? inr(amounts.platformFee) : 'Waived'}</span></div>
                                        <div className="flex justify-between font-semibold pt-1"><span className="text-gray-700">Total</span><span className="text-gray-900">{inr(amounts.total)}</span></div>
                                    </div>
                                    <div className="space-y-2">
                                        {bookingDetails.paymentMode === 'CASH' ? (
                                            <>
                                                <div className="flex justify-between items-center">
                                                    <span className="text-sm text-gray-500 font-medium">Payment Method</span>
                                                    <span className="font-semibold text-amber-600 flex items-center gap-1">
                                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                                                        </svg>
                                                        Cash at Pickup
                                                    </span>
                                                </div>
                                                <div className="flex justify-between items-center">
                                                    <span className="text-sm text-gray-500 font-medium">Amount Payable</span>
                                                    <span className="font-bold text-primary text-lg">{inr(amounts.total)}</span>
                                                </div>
                                                <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                                                    <p className="text-xs text-amber-800 font-medium flex items-start gap-2">
                                                        <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                                                            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                                                        </svg>
                                                        <span>Please bring exact cash amount at the time of vehicle pickup. No platform fee applied!</span>
                                                    </p>
                                                </div>
                                            </>
                                        ) : (
                                            <>
                                                <div className="flex justify-between items-center">
                                                    <span className="text-sm text-gray-500 font-medium">Status</span>
                                                    <span className="font-semibold text-green-600 flex items-center gap-1">
                                                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                                        </svg>
                                                        Payment Successful
                                                    </span>
                                                </div>
                                                <div className="flex justify-between items-center">
                                                    <span className="text-sm text-gray-500 font-medium">Total Paid</span>
                                                    <span className="font-bold text-primary">{inr(amounts.paid)}</span>
                                                </div>
                                                <div className="flex justify-between items-center">
                                                    <span className="text-sm text-gray-500 font-medium">Transaction ID</span>
                                                    <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded text-gray-700">{transactionId}</span>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="mt-8 flex flex-col sm:flex-row justify-center gap-4">
                        <button onClick={handleGetDirections} className="bg-primary text-white font-semibold py-2 px-6 rounded-lg hover:bg-primary-dark transition flex items-center justify-center gap-2 shadow-sm">
                            <LocationMarkerIcon className="w-5 h-5" /> Get Directions
                        </button>
                        <button onClick={handleDownloadReceipt} className="border border-primary text-primary font-semibold py-2 px-6 rounded-lg hover:bg-primary/5 transition flex items-center justify-center gap-2">
                            <DocumentDownloadIcon className="w-5 h-5" /> Download Receipt
                        </button>
                        <button onClick={handleShare} className="border border-primary text-primary font-semibold py-2 px-6 rounded-lg hover:bg-primary/5 transition">
                            Share Details
                        </button>
                    </div>

                </div>

                {/* Guest Checkout & 1-Click Google Save Card */}
                <div className="mt-8 bg-white p-6 md:p-8 rounded-xl shadow-lg border border-emerald-100">
                    {googleEmail ? (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="flex items-start gap-3">
                                <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 font-bold">✓</span>
                                <div>
                                    <h3 className="text-base font-extrabold text-[#2A3547]">Details Saved to Your Google Account</h3>
                                    <p className="text-xs text-gray-600 mt-1">
                                        Signed in as <span className="font-semibold text-primary">{googleEmail}</span>. Your rider details will auto-fill next time you book.
                                    </p>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                            <div className="space-y-1.5">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    Booked as Guest · No Account Required
                                </span>
                                <h3 className="text-lg font-extrabold text-[#2A3547]">
                                    Save your details with Google for faster rides
                                </h3>
                                <p className="text-xs text-gray-600 leading-relaxed max-w-xl">
                                    Your Booking ID (<span className="font-mono font-bold text-primary">{bookingId}</span>) is saved on this device so you can track it anytime{user?.emailId ? <> and your confirmation is sent to <span className="font-semibold text-gray-800">{user.emailId}</span></> : ''}. Sign up with Google in 1 click to save your rider &amp; KYC details and skip filling forms next time.
                                </p>
                                {googleError && (
                                    <p className="text-xs font-semibold text-rose-600 mt-1">{googleError}</p>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={handleGoogleSignUp}
                                disabled={isGoogleLoading}
                                className="shrink-0 inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs shadow-sm transition-all disabled:opacity-60"
                            >
                                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                                </svg>
                                <span>{isGoogleLoading ? 'Connecting…' : 'Continue with Google'}</span>
                            </button>
                        </div>
                    )}

                    {guestBookings.length > 0 && (
                        <div className="mt-5 pt-4 border-t border-slate-100">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                                Saved Bookings on This Device ({guestBookings.length})
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {guestBookings.slice(0, 4).map(b => (
                                    <div key={b.bookingId} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 border border-slate-200/70 px-3.5 py-2.5 text-xs">
                                        <div className="min-w-0">
                                            <p className="font-mono font-bold text-primary truncate">{b.bookingId}</p>
                                            <p className="text-slate-600 truncate">{b.bikeName} · {b.pickupLocation || 'Bangalore'}</p>
                                        </div>
                                        <span className="shrink-0 font-bold text-slate-800">₹{Math.round(b.totalFare)}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                <div className="text-center mt-10">
                    <h3 className="text-lg font-heading font-extrabold uppercase tracking-widest mb-2">Manage your booking with our app!</h3>
                    <p className="text-gray-600 mb-4">Get trip reminders, easy extensions, and exclusive offers.</p>
                    <div className="flex items-center justify-center gap-4">
                        <a href="#" aria-label="Get it on Google Play" onClick={handleStoreClick}>
                            <img src="https://upload.wikimedia.org/wikipedia/commons/7/78/Google_Play_Store_badge_EN.svg" alt="Google Play Store badge" className="h-12" />
                        </a>
                        <a href="#" aria-label="Download on the App Store" onClick={handleStoreClick}>
                            <img src="https://developer.apple.com/assets/elements/badges/download-on-the-app-store.svg" alt="Apple App Store badge" className="h-12" />
                        </a>
                    </div>
                </div>

                <div className="text-center mt-10">
                    <button onClick={onBookAnother} className="bg-green-800 text-white font-bold py-3 px-8 rounded-lg hover:bg-green-900 transition-all">
                        Book Another Ride
                    </button>
                </div>

                <div className="mt-10">
                    <div className="bg-white p-8 rounded-xl shadow-lg">
                        {!reviewSubmitted ? (
                            <form onSubmit={handleReviewSubmit}>
                                <h3 className="text-xl font-heading font-extrabold uppercase tracking-widest text-center mb-4">Rate Your Ride</h3>
                                <div className="flex justify-center mb-4">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                        <button
                                            type="button"
                                            key={star}
                                            onMouseEnter={() => setHoverRating(star)}
                                            onMouseLeave={() => setHoverRating(0)}
                                            onClick={() => setRating(star)}
                                            aria-label={`Rate ${star} stars`}
                                        >
                                            <StarIcon className={`w-8 h-8 cursor-pointer ${star <= (hoverRating || rating) ? 'text-yellow-400' : 'text-gray-300'}`} />
                                        </button>
                                    ))}
                                </div>
                                <textarea
                                    value={reviewText}
                                    onChange={(e) => setReviewText(e.target.value)}
                                    rows={4}
                                    placeholder="Tell us about your experience..."
                                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary"
                                    required
                                />
                                <button
                                    type="submit"
                                    disabled={rating === 0 || reviewText.trim() === ''}
                                    className="w-full mt-4 bg-primary text-white font-bold py-3 rounded-lg hover:bg-opacity-90 transition-all disabled:opacity-50"
                                >
                                    Submit Review
                                </button>
                            </form>
                        ) : (
                            <div className="text-center">
                                <CheckCircleIcon className="w-12 h-12 text-secondary mx-auto" />
                                <h3 className="text-lg font-semibold mt-2">Thank you for your feedback!</h3>
                                <p className="text-gray-600">Your review has been submitted for approval.</p>
                            </div>
                        )}
                    </div>
                </div>

            </div>
        </div>
    );
};

export default ConfirmationPage;