import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '../supabaseClient';

type DocumentKind = 'aadhaar' | 'pan' | 'license' | 'local-address-proof';

type BookingDocumentReferences = {
    aadhaarUrl?: string;
    panUrl?: string;
    licenseUrl?: string;
    localAddressProofUrl?: string;
};

async function uploadEncryptedDocument(file: File, kind: DocumentKind): Promise<string> {
    if (file.size === 0 || file.size > 10 * 1024 * 1024) {
        throw new Error('Document must be 10 MB or smaller.');
    }

    const form = new FormData();
    form.append('kind', kind);
    form.append('file', file);

    const { data, error } = await supabase.functions.invoke('secure-document', { body: form });
    if (error) {
        let message = 'Secure document upload failed. Please try again.';
        if (error instanceof FunctionsHttpError) {
            try {
                const response = await error.context.json();
                if (typeof response?.error === 'string') message = response.error;
            } catch {
                // Keep the generic message when the function did not return JSON.
            }
        }
        throw new Error(message);
    }
    if (typeof data?.reference !== 'string' || !/^encrypted:(aadhaar|pan|license|local-address-proof)\/[0-9a-f-]+\.rrdoc$/.test(data.reference)) {
        throw new Error('Secure document upload did not return a valid reference.');
    }
    return data.reference;
}

/** Upload identity documents through the server, which encrypts them before storage. */
export async function uploadBookingDocuments(documents: {
    aadhaar?: File;
    pan?: File;
    license?: File;
    localAddressProof?: File;
}): Promise<BookingDocumentReferences> {
    const results: BookingDocumentReferences = {};

    if (documents.aadhaar) results.aadhaarUrl = await uploadEncryptedDocument(documents.aadhaar, 'aadhaar');
    if (documents.pan) results.panUrl = await uploadEncryptedDocument(documents.pan, 'pan');
    if (documents.license) results.licenseUrl = await uploadEncryptedDocument(documents.license, 'license');
    if (documents.localAddressProof) results.localAddressProofUrl = await uploadEncryptedDocument(documents.localAddressProof, 'local-address-proof');

    return results;
}

// ── Admin: open documents and ID numbers (decrypted by the server, every view logged) ──

async function secureDocumentRequest(params: Record<string, string>): Promise<Response> {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new Error('Please sign in again.');
    const base = import.meta.env.VITE_SUPABASE_URL as string;
    const res = await fetch(`${base}/functions/v1/secure-document?${new URLSearchParams(params)}`, {
        headers: { Authorization: `Bearer ${token}`, apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string },
    });
    if (!res.ok) {
        let message = 'Could not open the document.';
        try { const body = await res.json(); if (typeof body?.error === 'string') message = body.error; } catch { /* keep generic */ }
        throw new Error(message);
    }
    return res;
}

/**
 * Opens an encrypted booking document in a new tab. Call it straight from a click:
 * the tab is opened first so pop-up blockers allow it, then filled when the file arrives.
 */
export async function openSecureDocument(reference: string, bookingRef?: string): Promise<void> {
    const tab = window.open('', '_blank');
    if (tab) tab.document.write('<p style="font-family:sans-serif;padding:24px;color:#475569">Opening document…</p>');
    try {
        const res = await secureDocumentRequest({ ref: reference, ...(bookingRef ? { booking: bookingRef } : {}) });
        const url = URL.createObjectURL(await res.blob());
        if (tab) tab.location.href = url;
        else {
            const a = document.createElement('a');
            a.href = url; a.download = 'booking-document'; document.body.appendChild(a); a.click(); a.remove();
        }
        setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000);
    } catch (err) {
        tab?.close();
        throw err;
    }
}

/** The full ID number of a rider, for an admin. Logged in the fleet history. */
export async function revealRiderIdNumber(riderId: string, bookingRef?: string): Promise<{ idNumber: string; idType: string | null }> {
    const res = await secureDocumentRequest({ action: 'reveal-id', rider: riderId, ...(bookingRef ? { booking: bookingRef } : {}) });
    return res.json();
}
