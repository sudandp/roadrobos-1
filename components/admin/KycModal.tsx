import React, { useEffect, useState } from 'react';
import { supabase } from '../../src/supabaseClient';
import { openSecureDocument, revealRiderIdNumber } from '../../src/utils/fileUpload';
import { Modal, Button, Badge, Spinner } from './ui';

// Rider KYC for one booking: contact details, ID number (masked, reveal on demand)
// and the encrypted documents. Opening a document or revealing the ID number is
// decrypted on the server and written to the fleet history with the staff email.

interface RiderRow {
    id: string;
    user_name: string | null;
    contact_number: string | null;
    alternate_number: string | null;
    email_id: string | null;
    local_address: string | null;
    permanent_address: string | null;
    id_proof: string | null;
    id_number_last4: string | null;
    aadhaar_document_url: string | null;
    pan_document_url: string | null;
    license_document_url: string | null;
    local_address_proof: string | null;
    local_address_proof_doc_url: string | null;
}

const DOCS: Array<{ key: keyof RiderRow; label: string }> = [
    { key: 'aadhaar_document_url', label: 'Aadhaar card' },
    { key: 'pan_document_url', label: 'PAN card' },
    { key: 'license_document_url', label: 'Driving licence' },
    { key: 'local_address_proof_doc_url', label: 'Local address proof' },
];

const KycModal: React.FC<{ riderInfoId: string; bookingRef: string; customer: string; onClose: () => void }> = ({ riderInfoId, bookingRef, customer, onClose }) => {
    const [rider, setRider] = useState<RiderRow | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState<string | null>(null);
    const [idNumber, setIdNumber] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        supabase
            .from('rider_information')
            .select('id, user_name, contact_number, alternate_number, email_id, local_address, permanent_address, id_proof, id_number_last4, aadhaar_document_url, pan_document_url, license_document_url, local_address_proof, local_address_proof_doc_url')
            .eq('id', riderInfoId)
            .maybeSingle()
            .then(({ data, error: e }) => {
                if (cancelled) return;
                if (e) setError(e.message);
                else if (!data) setError('No rider record for this booking.');
                else setRider(data as RiderRow);
                setLoading(false);
            });
        return () => { cancelled = true; };
    }, [riderInfoId]);

    const open = async (key: string, ref: string) => {
        setBusy(key); setError(null);
        try { await openSecureDocument(ref, bookingRef); }
        catch (e: any) { setError(e?.message || 'Could not open the document.'); }
        finally { setBusy(null); }
    };

    const reveal = async () => {
        setBusy('id'); setError(null);
        try {
            const r = await revealRiderIdNumber(riderInfoId, bookingRef);
            setIdNumber(r.idNumber);
            setTimeout(() => setIdNumber(null), 60_000); // hide again after a minute
        } catch (e: any) {
            setError(e?.message || 'Could not show the ID number.');
        } finally {
            setBusy(null);
        }
    };

    const formatId = (v: string) => (/^\d{12}$/.test(v) ? v.replace(/(\d{4})(\d{4})(\d{4})/, '$1 $2 $3') : v);

    return (
        <Modal title={`Rider documents · ${bookingRef}`} description={`${customer}. Documents are stored encrypted; each one you open is recorded in Fleet History.`} onClose={onClose}
            footer={<Button variant="secondary" onClick={onClose}>Close</Button>}>
            {loading ? <div className="flex justify-center py-6"><Spinner /></div> : !rider ? (
                <p className="text-sm text-rose-600">{error}</p>
            ) : (
                <div className="space-y-5 text-sm">
                    <dl className="grid grid-cols-[120px_1fr] gap-x-3 gap-y-1.5">
                        <dt className="text-slate-500">Name</dt><dd className="font-medium text-slate-900">{rider.user_name || '—'}</dd>
                        <dt className="text-slate-500">Phone</dt><dd>{rider.contact_number || '—'}{rider.alternate_number ? ` · alt ${rider.alternate_number}` : ''}</dd>
                        <dt className="text-slate-500">Email</dt><dd className="break-all">{rider.email_id || '—'}</dd>
                        <dt className="text-slate-500">Local address</dt><dd>{rider.local_address || '—'}</dd>
                        <dt className="text-slate-500">Permanent</dt><dd>{rider.permanent_address || '—'}</dd>
                        <dt className="text-slate-500">{rider.id_proof || 'ID'} no.</dt>
                        <dd className="flex items-center gap-2">
                            {idNumber ? <span className="font-mono font-semibold tracking-wide">{formatId(idNumber)}</span>
                                : rider.id_number_last4 ? <span className="font-mono">•••• {rider.id_number_last4}</span> : <span className="text-slate-400">Not on file</span>}
                            {rider.id_number_last4 && !idNumber && (
                                <button type="button" onClick={reveal} disabled={busy === 'id'} className="text-xs font-semibold text-brand hover:underline disabled:text-slate-400">
                                    {busy === 'id' ? 'Showing…' : 'Show full number'}
                                </button>
                            )}
                        </dd>
                    </dl>

                    <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">Documents</p>
                        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                            {DOCS.map(d => {
                                const ref = rider[d.key] as string | null;
                                const label = d.key === 'local_address_proof_doc_url' && rider.local_address_proof ? `${d.label} (${rider.local_address_proof})` : d.label;
                                return (
                                    <li key={d.key} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                                        <span className="text-slate-800">{label}</span>
                                        {!ref ? <span className="text-xs text-slate-400">Not uploaded</span>
                                            : ref.startsWith('encrypted:') ? (
                                                <div className="flex items-center gap-2">
                                                    <Badge tone="success">Encrypted</Badge>
                                                    <Button size="sm" variant="secondary" disabled={busy === d.key} onClick={() => open(d.key, ref)}>{busy === d.key ? 'Opening…' : 'Open'}</Button>
                                                </div>
                                            ) : <Badge tone="warning">Old upload, not viewable here</Badge>}
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                    {error && <p className="text-sm text-rose-600">{error}</p>}
                </div>
            )}
        </Modal>
    );
};

export default KycModal;
