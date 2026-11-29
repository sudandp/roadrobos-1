type DocumentKind = 'aadhaar' | 'pan' | 'license' | 'local-address-proof';

const REFERENCE_PATTERN = /^encrypted:(aadhaar|pan|license|local-address-proof)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.rrdoc$/;

export function secureDocumentRef(value: unknown, kind: DocumentKind, required = false): string | null {
  if (value == null || value === '') {
    if (required) throw new Error(`Missing ${kind} document`);
    return null;
  }
  if (typeof value !== 'string' || !REFERENCE_PATTERN.test(value) || !value.startsWith(`encrypted:${kind}/`)) {
    throw new Error(`Invalid ${kind} document reference`);
  }
  return value;
}

export function validateBookingDocumentRefs(rider: Record<string, unknown> | null | undefined): void {
  secureDocumentRef(rider?.aadhaarDocumentUrl, 'aadhaar', true);
  secureDocumentRef(rider?.panDocumentUrl, 'pan', true);
  secureDocumentRef(rider?.licenseDocumentUrl, 'license');
  secureDocumentRef(rider?.localAddressProofDocumentUrl, 'local-address-proof');
}
