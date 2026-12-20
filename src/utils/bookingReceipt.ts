import type { BookingDetails } from '../../types';

// Narrow, sectioned rental receipt (80 mm wide, height fits the content).
// Amounts come from the server quote stored with the booking, never from the
// browser's own price estimate.

export interface ReceiptContact {
    email?: string;
    phone?: string;
    hubAddress?: string;
}

const BRAND: [number, number, number] = [8, 76, 62];
const MUTED: [number, number, number] = [110, 116, 126];
const INK: [number, number, number] = [30, 35, 45];
const W = 80;
const M = 6; // side margin
const RIGHT = W - M;

// Built-in PDF fonts have no ₹ glyph, so amounts use "Rs.".
export const money = (n: number) =>
    `Rs. ${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function formatDateTime(date: string, time: string): string {
    if (!date) return 'N/A';
    const d = new Date(`${date}T${time || '00:00'}`);
    if (Number.isNaN(d.getTime())) return `${date} ${time || ''}`.trim();
    return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
}

export function rentalDuration(b: Pick<BookingDetails, 'searchParams'>): string {
    const { pickupDate, pickupTime, dropDate, dropTime } = b.searchParams;
    const start = new Date(`${pickupDate}T${pickupTime || '00:00'}`).getTime();
    const end = new Date(`${dropDate}T${dropTime || '00:00'}`).getTime();
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return '';
    const hours = Math.round((end - start) / 36e5);
    const days = Math.floor(hours / 24);
    const rest = hours % 24;
    return [days && `${days} day${days > 1 ? 's' : ''}`, rest && `${rest} hr${rest > 1 ? 's' : ''}`].filter(Boolean).join(' ') || '1 hr';
}

/** The amounts to print. Falls back to the stored totals for older sessions. */
export function receiptAmounts(b: BookingDetails) {
    const q = b.quote;
    const total = q?.totalPayable ?? b.totalPayable ?? b.totalFare ?? 0;
    const platformFee = q?.platformFee ?? b.platformFee ?? 0;
    const discount = q?.discount ?? 0;
    const weekendSurcharge = q?.weekendSurcharge ?? 0;
    const baseFare = q?.baseFare ?? Math.max(0, total - platformFee + discount - weekendSurcharge);
    const paid = b.paymentStatus === 'PAID'; // online, or cash already collected by staff
    return {
        baseFare, weekendSurcharge, discount, platformFee, total,
        offerCode: q?.offerCode ?? b.couponCode ?? null,
        paid: paid ? total : 0,
        due: paid ? 0 : total,
    };
}

async function loadLogo(): Promise<string | null> {
    try {
        const res = await fetch('/logo-mark.png');
        if (!res.ok) return null;
        const blob = await res.blob();
        return await new Promise<string>((resolve, reject) => {
            const r = new FileReader();
            r.onload = () => resolve(String(r.result));
            r.onerror = reject;
            r.readAsDataURL(blob);
        });
    } catch {
        return null;
    }
}

type Doc = import('jspdf').jsPDF;

/** Draws the receipt and returns the height used, so it can run twice: measure, then print. */
function draw(doc: Doc, b: BookingDetails, contact: ReceiptContact, logo: string | null): number {
    const a = receiptAmounts(b);
    let y = 8;

    const font = (size: number, style: 'normal' | 'bold' = 'normal', color = INK) => {
        doc.setFont('helvetica', style);
        doc.setFontSize(size);
        doc.setTextColor(...color);
    };
    const dashed = () => {
        y += 2.5;
        doc.setDrawColor(190, 194, 200);
        doc.setLineWidth(0.2);
        doc.setLineDashPattern([1, 0.8], 0);
        doc.line(M, y, RIGHT, y);
        doc.setLineDashPattern([], 0);
        y += 4.5;
    };
    const heading = (text: string) => {
        font(7, 'bold', BRAND);
        doc.setCharSpace(0.4);
        doc.text(text.toUpperCase(), M, y);
        doc.setCharSpace(0);
        y += 4.5;
    };
    /** Label on the left, value right-aligned; long values wrap. */
    const row = (label: string, value: string, opts: { bold?: boolean; size?: number; color?: [number, number, number] } = {}) => {
        const size = opts.size ?? 8;
        font(size, opts.bold && size >= 10 ? 'bold' : 'normal', size >= 10 ? (opts.color ?? INK) : MUTED);
        doc.text(label, M, y);
        font(size, opts.bold ? 'bold' : 'normal', opts.color ?? INK);
        const lines: string[] = doc.splitTextToSize(value || '-', RIGHT - M - 26);
        lines.forEach((line, i) => doc.text(line, RIGHT, y + i * (size * 0.42), { align: 'right' }));
        y += Math.max(1, lines.length) * (size * 0.42) + 1.6;
    };

    // Header: logo, name, contact
    if (logo) {
        try { doc.addImage(logo, 'PNG', M, y - 2, 12, 12); } catch { /* skip a bad image */ }
    }
    const tx = logo ? M + 15 : M;
    font(13, 'bold', BRAND);
    doc.text("RoAd RoBo's", tx, y + 3);
    font(7, 'normal', MUTED);
    doc.text('Bike & Scooter Rentals', tx, y + 7);
    y += 14;
    font(7.5, 'normal', INK);
    const contactLine = [contact.phone, contact.email].filter(Boolean).join('  |  ');
    if (contactLine) { doc.text(contactLine, M, y); y += 3.8; }
    doc.text('www.roadrobos.com', M, y);
    y += 1;
    dashed();

    // Receipt number and date
    font(6.5, 'bold', MUTED);
    doc.setCharSpace(0.4);
    doc.text('RECEIPT #', M, y);
    doc.setCharSpace(0);
    doc.text('D A T E', RIGHT, y, { align: 'right' });
    y += 4.2;
    const issued = b.confirmedAt ? new Date(b.confirmedAt) : new Date();
    font(8.5, 'bold');
    doc.text(b.bookingId, M, y);
    font(8);
    doc.text(issued.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }), RIGHT, y, { align: 'right' });
    y += 1;
    dashed();

    // Renter
    font(7, 'bold', MUTED);
    doc.text('RENTER:', M, y);
    font(8.5, 'bold');
    doc.text(b.user.userName || 'Customer', M + 13, y);
    y += 4;
    font(7.5, 'normal', INK);
    [b.user.contactNumber, b.user.emailId].filter(Boolean).forEach(line => { doc.text(line, M, y); y += 3.6; });
    const address = b.user.localAddress || b.user.permanentAddress;
    if (address) {
        const lines: string[] = doc.splitTextToSize(address, RIGHT - M);
        lines.slice(0, 3).forEach(line => { doc.text(line, M, y); y += 3.6; });
    }
    y -= 3;
    dashed();

    // Rental details
    heading('Rental details');
    row('Booking ID', b.bookingId);
    row('Bike', b.bike.name);
    if (b.bike.type) row('Bike type', b.bike.type);
    const hub = [b.searchParams.pickupLocation, b.searchParams.city].filter(Boolean).join(', ');
    if (hub) row('Pickup hub', hub);
    if (contact.hubAddress) {
        font(7.5, 'normal', MUTED);
        const hubLines: string[] = doc.splitTextToSize(contact.hubAddress, RIGHT - M);
        hubLines.slice(0, 2).forEach(line => { doc.text(line, M, y); y += 3.5; });
    }
    row('Rental start', formatDateTime(b.searchParams.pickupDate, b.searchParams.pickupTime));
    row('Return by', formatDateTime(b.searchParams.dropDate, b.searchParams.dropTime));
    const duration = rentalDuration(b);
    if (duration) row('Duration', duration);
    row('Helmet', b.addons?.helmet ? 'Yes' : 'No');
    y -= 1.6;
    dashed();

    // Fare breakup
    heading('Fare breakup');
    row('Base rental fare', money(a.baseFare));
    if (a.weekendSurcharge > 0) row('Weekend surcharge', money(a.weekendSurcharge));
    if (a.discount > 0) row(a.offerCode ? `Discount (${a.offerCode})` : 'Discount', `- ${money(a.discount)}`, { color: [5, 120, 85] });
    row('Platform fee', a.platformFee > 0 ? money(a.platformFee) : 'Waived');
    y -= 1.6;
    dashed();
    row('TOTAL', money(a.total), { bold: true, size: 10.5, color: BRAND });
    y -= 1.6;
    dashed();

    // Payment
    heading('Payment');
    row('Method', b.paymentMode === 'ONLINE' ? 'Online (Razorpay)' : 'Cash at pickup');
    row('Status', a.due > 0 ? 'Due at pickup' : 'Paid', { bold: true, color: a.due > 0 ? [180, 100, 0] : [5, 120, 85] });
    if (b.paymentMode === 'ONLINE' && b.transactionId) row('Transaction ID', b.transactionId);
    if (b.paymentMode === 'ONLINE') row('Paid on', issued.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }));
    row('Amount paid', money(a.paid), { bold: true });
    row('Balance due', money(a.due), { bold: a.due > 0 });
    y -= 1.6;
    dashed();

    // Footer
    font(7, 'normal', MUTED);
    const notes = [
        'Please carry your original driving licence and Aadhaar card at pickup.',
        'Thank you for riding with RoAd RoBo\'s!',
        'This is a computer-generated receipt.',
    ];
    notes.forEach(n => {
        const lines: string[] = doc.splitTextToSize(n, RIGHT - M);
        lines.forEach(line => { doc.text(line, W / 2, y, { align: 'center' }); y += 3.4; });
    });
    return y + 4;
}

export async function downloadBookingReceipt(b: BookingDetails, contact: ReceiptContact = {}) {
    const { jsPDF } = await import('jspdf');
    const logo = await loadLogo();
    // Pass 1 measures, pass 2 prints on a page of exactly that height.
    const height = draw(new jsPDF({ unit: 'mm', format: [W, 600] }), b, contact, logo);
    const doc = new jsPDF({ unit: 'mm', format: [W, Math.max(120, Math.ceil(height))] });
    draw(doc, b, contact, logo);
    doc.setProperties({ title: `Receipt ${b.bookingId}`, author: "RoAd RoBo's" });
    doc.save(`receipt-${b.bookingId}.pdf`);
}
