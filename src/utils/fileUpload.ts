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
