import { secureDocumentRef, validateBookingDocumentRefs } from './secureDocumentRef.ts';

const id = '01234567-89ab-4cde-8fab-0123456789ab';

Deno.test('booking accepts encrypted references for the correct document kinds', () => {
  const aadhaar = `encrypted:aadhaar/${id}.rrdoc`;
  const pan = `encrypted:pan/${id}.rrdoc`;
  validateBookingDocumentRefs({ aadhaarDocumentUrl: aadhaar, panDocumentUrl: pan });
  if (secureDocumentRef(aadhaar, 'aadhaar', true) !== aadhaar) throw new Error('Reference changed');
});

Deno.test('booking rejects public URLs and swapped document references', () => {
  for (const bad of ['https://example.com/aadhaar.jpg', `encrypted:pan/${id}.rrdoc`]) {
    try {
      secureDocumentRef(bad, 'aadhaar', true);
      throw new Error('Bad reference was accepted');
    } catch (error) {
      if (error instanceof Error && error.message === 'Bad reference was accepted') throw error;
    }
  }
});

Deno.test('legacy document URLs are rejected', () => {
  const origin = 'https://project.supabase.co';
  const rider = {
    aadhaarDocumentUrl: `${origin}/storage/v1/object/public/booking-documents/aadhaar/1795941298_abc123.jpg`,
    panDocumentUrl: `${origin}/storage/v1/object/public/booking-documents/pan/1795941299_def456.pdf`,
  };
  try {
    validateBookingDocumentRefs(rider);
    throw new Error('Legacy URL was accepted');
  } catch (error) {
    if (error instanceof Error && error.message === 'Legacy URL was accepted') throw error;
  }
});
