import React, { useState, useRef } from 'react';
import { performOCR, type ParsedDocumentData } from '../src/utils/ocrEngine';
import { DocumentTextIcon, XIcon, CheckCircleIcon, RefreshIcon, CameraIcon, UploadIcon } from './icons/Icons';
import { motion, AnimatePresence } from 'framer-motion';

interface DocumentScannerProps {
  onDataExtracted: (data: Partial<ParsedDocumentData>, file?: File) => void;
  onClose: () => void;
}

const DocumentScanner: React.FC<DocumentScannerProps> = ({ onDataExtracted, onClose }) => {
  const [step, setStep] = useState<'IDLE' | 'SCANNING' | 'PREVIEW' | 'ERROR'>('IDLE');
  const [docType, setDocType] = useState<'Aadhaar' | 'PAN'>('Aadhaar');
  const [progress, setProgress] = useState(0);
  const [extractedData, setExtractedData] = useState<Partial<ParsedDocumentData> | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const startScan = async (file: File) => {
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type) || file.size > 10 * 1024 * 1024) {
      setErrorMsg('Choose a PDF, JPG or PNG file up to 10 MB.');
      setStep('ERROR');
      return;
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setStep('SCANNING');
    setProgress(0);

    try {
      const data = await performOCR(file, docType, (p) => setProgress(p));
      setExtractedData(data);
      setStep('PREVIEW');
    } catch (err: any) {
      console.error(err);
      setErrorMsg(
        err?.message === 'NO_FIELDS_FOUND'
          ? 'No details found on this image. Please upload a clear photo of the card.'
          : err?.message === 'OCR_UNAVAILABLE'
            ? 'Card reading is unavailable right now. Please type your details.'
            : 'Could not read this card. Please upload a sharper photo or type your details.'
      );
      setStep('ERROR');
    }
  };

  const handleApply = () => {
    if (extractedData) {
      onDataExtracted(extractedData, selectedFile || undefined);
      onClose();
    }
  };

  const reset = () => {
    setStep('IDLE');
    setExtractedData(null);
    setSelectedFile(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100] p-4 backdrop-blur-sm">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden"
      >
        {/* Modal Header */}
        <div className="p-6 border-b flex justify-between items-center bg-primary text-white">
          <div className="flex items-center gap-3">
            <div className="bg-white/20 p-2 rounded-xl">
              <DocumentTextIcon className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xl font-bold">Quick Document Scan</h3>
              <p className="text-white/70 text-sm">Save time with OCR auto-fill</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors">
            <XIcon className="w-6 h-6" />
          </button>
        </div>

        <div className="p-8">
          <AnimatePresence mode="wait">
            {step === 'IDLE' && (
              <motion.div 
                key="idle"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-8"
              >
                <div className="flex p-1 bg-gray-100 rounded-2xl">
                  <button 
                    onClick={() => setDocType('Aadhaar')}
                    className={`flex-1 py-3 px-4 rounded-xl font-bold transition-all ${docType === 'Aadhaar' ? 'bg-white shadow-md text-primary scale-100' : 'text-gray-500 scale-95 opacity-70 hover:opacity-100'}`}
                  >
                    Aadhaar Card
                  </button>
                  <button 
                    onClick={() => setDocType('PAN')}
                    className={`flex-1 py-3 px-4 rounded-xl font-bold transition-all ${docType === 'PAN' ? 'bg-white shadow-md text-primary scale-100' : 'text-gray-500 scale-95 opacity-70 hover:opacity-100'}`}
                  >
                    PAN Card
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="group flex flex-col items-center justify-center p-10 bg-gray-50 border-2 border-dashed border-gray-200 rounded-3xl hover:border-primary hover:bg-primary/5 transition-all"
                  >
                    <div className="bg-primary/10 p-4 rounded-2xl mb-4 group-hover:scale-110 transition-all">
                      <UploadIcon className="w-8 h-8 text-primary" />
                    </div>
                    <span className="font-bold text-gray-900 mb-1">Upload File</span>
                    <span className="text-sm text-gray-500">JPG, PNG or PDF (Max 10MB)</span>
                    <input 
                      type="file" 
                      accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                      className="hidden" 
                      ref={fileInputRef}
                      onChange={(e) => e.target.files?.[0] && startScan(e.target.files[0])}
                    />
                  </button>

                  <button 
                    onClick={() => cameraInputRef.current?.click()}
                    className="group flex flex-col items-center justify-center p-10 bg-gray-50 border-2 border-dashed border-gray-200 rounded-3xl hover:border-primary hover:bg-primary/5 transition-all"
                  >
                    <div className="bg-primary/10 p-4 rounded-2xl mb-4 group-hover:scale-110 transition-all">
                      <CameraIcon className="w-8 h-8 text-primary" />
                    </div>
                    <span className="font-bold text-gray-900 mb-1">Take Photo</span>
                    <span className="text-sm text-gray-500">Use your camera</span>
                    <input 
                      type="file" 
                      accept="image/*" 
                      capture="environment" 
                      className="hidden" 
                      ref={cameraInputRef}
                      onChange={(e) => e.target.files?.[0] && startScan(e.target.files[0])}
                    />
                  </button>
                </div>
              </motion.div>
            )}

            {step === 'SCANNING' && (
              <motion.div 
                key="scanning"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col items-center justify-center py-8 text-center"
              >
                <div className="relative w-64 h-44 mb-8 bg-gray-900/5 rounded-3xl overflow-hidden border-2 border-primary/20 shadow-inner group">
                  {selectedFile?.type === 'application/pdf' ? (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gray-50/50">
                      <DocumentTextIcon className="w-16 h-16 text-primary mb-2 opacity-30 animate-pulse" />
                      <span className="text-[10px] font-black uppercase tracking-tighter text-primary/60">Converting PDF...</span>
                    </div>
                  ) : (
                    <img 
                      src={previewUrl!} 
                      className="w-full h-full object-cover opacity-60 grayscale scale-110" 
                      alt="Scanning" 
                    />
                  )}
                  
                  <motion.div 
                    className="absolute left-0 right-0 h-1 bg-primary shadow-[0_0_15px_rgba(34,197,94,0.8)] z-20"
                    animate={{ top: ['0%', '100%', '0%'] }}
                    transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                  />
                  
                  <div className="absolute inset-4 z-10 pointer-events-none">
                    <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-primary rounded-tl-lg" />
                    <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-primary rounded-tr-lg" />
                    <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-primary rounded-bl-lg" />
                    <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-primary rounded-br-lg" />
                  </div>
                </div>

                <div className="space-y-3 text-center">
                  <h4 className="text-2xl font-black text-primary uppercase tracking-tighter flex items-center justify-center gap-3">
                    {progress < 30 ? 'Robo-Initializing' : progress < 90 ? 'Analyzing Archive' : 'Finishing Scan'}
                    <span className="flex h-3 w-3 rounded-full bg-primary animate-ping" />
                  </h4>
                  <p className="text-gray-500 font-bold text-[10px] max-w-sm mx-auto uppercase tracking-widest animate-pulse">
                    Processing {docType} Core... {progress}%
                  </p>
                  
                  <div className="mt-6 w-full max-w-sm bg-gray-100 h-1.5 rounded-full overflow-hidden mx-auto shadow-inner">
                    <motion.div 
                      className="h-full bg-primary"
                      initial={{ width: 0 }}
                      animate={{ width: `${progress}%` }}
                      transition={{ duration: 0.5 }}
                    />
                  </div>
                </div>
              </motion.div>
            )}

            {step === 'PREVIEW' && extractedData && (
              <motion.div 
                key="preview"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="space-y-8"
              >
                <div className="flex flex-col md:flex-row gap-8 items-start">
                  <div className="w-full md:w-2/5 shrink-0 relative group">
                    <div className="relative rounded-2xl overflow-hidden shadow-2xl border-2 border-primary/10 bg-black/5 aspect-[4/3]">
                      <img 
                        src={extractedData.processedImage || previewUrl!} 
                        className="w-full h-full object-contain" 
                        alt="OCR Result" 
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent pointer-events-none" />
                      <div className="absolute inset-6 pointer-events-none opacity-40 group-hover:opacity-100 transition-opacity duration-500">
                        <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-primary" />
                        <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-primary" />
                        <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-primary" />
                        <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-primary" />
                      </div>
                    </div>
                    <div className="absolute -bottom-3 -right-3 bg-primary text-white p-2 rounded-xl shadow-lg border-4 border-white">
                      <CheckCircleIcon className="w-5 h-5" />
                    </div>
                  </div>

                  <div className="flex-1 space-y-6 w-full">
                    <div className="flex items-center gap-3 text-primary bg-primary/5 p-4 rounded-2xl border border-primary/10 shadow-sm">
                      <div className="bg-primary/20 p-2 rounded-lg">
                        <CameraIcon className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <span className="font-black text-[10px] uppercase tracking-widest block text-primary/60">System Message</span>
                        <span className="font-bold text-sm text-gray-900">Archive Success - Identity Decoded</span>
                      </div>
                    </div>
                    
                    <div className="space-y-4">
                      <div className="group">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block px-1 mb-1.5 group-focus-within:text-primary transition-colors">Extracted Name</label>
                        <input 
                          type="text" 
                          value={extractedData.userName || ''} 
                          onChange={(e) => setExtractedData({...extractedData, userName: e.target.value})}
                          className="w-full p-4 bg-white border-2 border-gray-100 rounded-2xl focus:border-primary focus:ring-4 focus:ring-primary/5 outline-none transition-all font-bold text-gray-900 shadow-sm"
                          placeholder="Detecting..."
                        />
                      </div>
                      <div className="group">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block px-1 mb-1.5 group-focus-within:text-primary transition-colors">{docType} Identifier</label>
                        <input 
                          type="text" 
                          value={extractedData.idNumber || ''} 
                          onChange={(e) => setExtractedData({...extractedData, idNumber: e.target.value})}
                          className="w-full p-4 bg-white border-2 border-gray-100 rounded-2xl focus:border-primary focus:ring-4 focus:ring-primary/5 outline-none transition-all font-bold text-gray-900 shadow-sm"
                          placeholder="Detecting..."
                        />
                      </div>
                      <div className="group">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block px-1 mb-1.5 group-focus-within:text-primary transition-colors">Registered Address</label>
                        <textarea 
                          value={extractedData.address || ''} 
                          onChange={(e) => setExtractedData({...extractedData, address: e.target.value})}
                          className="w-full p-4 bg-white border-2 border-gray-100 rounded-2xl focus:border-primary focus:ring-4 focus:ring-primary/5 outline-none transition-all font-bold text-gray-900 shadow-sm resize-none h-20"
                          placeholder="Reviewing..."
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-4 pt-6 border-t border-gray-100">
                  <button onClick={reset} className="flex-1 py-4 font-black text-gray-400 hover:text-gray-900 hover:bg-gray-100 rounded-2xl transition-all uppercase tracking-widest text-[10px]">
                    Reject & Restart
                  </button>
                  <button 
                    onClick={handleApply}
                    className="flex-[1.5] py-4 bg-primary text-white font-black rounded-2xl shadow-xl shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all uppercase tracking-widest text-[10px] flex items-center justify-center gap-2"
                  >
                    Confirm & Sync Sync Archive
                    <CheckCircleIcon className="w-5 h-5" />
                  </button>
                </div>
              </motion.div>
            )}

            {step === 'ERROR' && (
              <motion.div 
                key="error"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-center py-10"
              >
                <div className="bg-red-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
                  <XIcon className="w-10 h-10 text-red-500" />
                </div>
                <h4 className="text-2xl font-bold text-gray-900 mb-2">Scan Failed</h4>
                <p className="text-gray-500 mb-8 max-w-sm mx-auto text-sm">{errorMsg}</p>
                <button onClick={reset} className="px-10 py-3 bg-primary text-white font-bold rounded-xl flex items-center gap-2 mx-auto shadow-lg shadow-primary/20">
                  <RefreshIcon className="w-5 h-5" />
                  Try Again
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
};

export default DocumentScanner;
