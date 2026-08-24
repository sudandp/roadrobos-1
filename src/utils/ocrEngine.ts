import { GoogleGenerativeAI } from '@google/generative-ai';
import * as pdfjsHost from 'pdfjs-dist';

// Initialize PDF.js worker source for version 5.x
const initPdfWorker = async () => {
  if (!pdfjsHost.GlobalWorkerOptions.workerSrc) {
    try {
      // Use the standard ESM worker path for 5.x
      const workerUrl = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;
      pdfjsHost.GlobalWorkerOptions.workerSrc = workerUrl;
    } catch (e) {
      console.warn('PDF.js worker initialization failed, falling back to CDN');
      pdfjsHost.GlobalWorkerOptions.workerSrc = 'https://unpkg.com/pdfjs-dist@5.6.205/build/pdf.worker.min.mjs';
    }
  }
};

// Initialize Gemini AI
const GEMINI_API_KEY = (import.meta as any).env?.VITE_GEMINI_API_KEY || (process.env as any).GEMINI_API_KEY;
const API_KEY = (import.meta as any).env?.VITE_API_KEY || (process.env as any).API_KEY;
const apiKey = GEMINI_API_KEY || API_KEY || '';

const genAI = new GoogleGenerativeAI(apiKey);
const model = genAI.getGenerativeModel({ model: 'gemini-flash-latest' });

export interface ParsedDocumentData {
  userName?: string;
  idNumber?: string;
  dob?: string;
  address?: string;
  documentType: 'Aadhaar' | 'PAN';
  confidence: number;
  processedImage?: string; // The specific image/page used for OCR
}

/**
 * Converts a file to a base64 string for Gemini
 */
const fileToBase64 = (file: File | Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const base64 = (reader.result as string).split(',')[1];
      resolve(base64);
    };
    reader.onerror = error => reject(error);
  });
};

/**
 * Converts a PDF file (first page) to a high-resolution image Blob
 */
const convertPdfToBlob = async (file: File): Promise<Blob> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsHost.getDocument({ data: arrayBuffer }).promise;
  const page = await pdf.getPage(1);
  
  const viewport = page.getViewport({ scale: 2.0 }); // 2x scale for better OCR
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  
  if (!context) throw new Error('Could not create canvas context');
  
  canvas.height = viewport.height;
  canvas.width = viewport.width;
  
  await (page as any).render({
    canvasContext: context,
    viewport: viewport
  }).promise;
  
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob!), 'image/jpeg', 0.95);
  });
};

/**
 * Runs high-accuracy AI OCR using Google Gemini 1.5
 */
export const performOCR = async (
  file: File, 
  type: 'Aadhaar' | 'PAN',
  onProgress?: (progress: number) => void
): Promise<ParsedDocumentData> => {
  await initPdfWorker();
  if (onProgress) onProgress(10); // Initialization

  try {
    let imageBlob: Blob;
    let previewUrl: string;

    if (file.type === 'application/pdf') {
      if (onProgress) onProgress(25); // PDF Conversion
      imageBlob = await convertPdfToBlob(file);
      previewUrl = URL.createObjectURL(imageBlob);
    } else {
      imageBlob = file;
      previewUrl = URL.createObjectURL(file);
    }

    if (onProgress) onProgress(40); // AI Uplink

    const base64Data = await fileToBase64(imageBlob);
    
    const prompt = `
      You are an expert document scanner for Indian Identity Cards (${type}).
      Scan this document and extract the following details precisely:
      1. Full Name (Identify the actual human name, ignore all taglines like "Mera Aadhaar", "Pehchan", or headers).
      2. ID Number (12-digit Aadhaar or 10-char alphanumeric PAN).
      3. Date of Birth (If visible, format as DD/MM/YYYY).
      4. Address (If visible, extract the full permanent address. For Aadhaar, this is usually on the back side - if provided - or the bottom section).

      Return ONLY a JSON object in this exact format:
      {
        "userName": "ACTUAL_NAME",
        "idNumber": "ID_NUMBER",
        "dob": "DOB",
        "address": "FULL_ADDRESS",
        "confidence": 95
      }

      Important: For e-Aadhaar vertical documents, correctly identify the card section and extract the name and address from there.
    `;

    const result = await model.generateContent([
      prompt,
      {
        inlineData: {
          data: base64Data,
          mimeType: 'image/jpeg'
        }
      }
    ]);

    if (onProgress) onProgress(90); // Finalizing

    const responseText = result.response.text();
    // Clean JSON response (sometimes Gemini wraps in markdown blocks)
    const jsonStr = responseText.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(jsonStr);

    return {
      userName: parsed.userName,
      idNumber: (parsed.idNumber || '').replace(/\s/g, '').toUpperCase(),
      dob: parsed.dob,
      address: parsed.address,
      documentType: type,
      confidence: parsed.confidence || 90,
      processedImage: previewUrl
    };

  } catch (error: any) {
    console.error('Gemini OCR Error:', error);
    
    // Specific handling for 503 (High Demand)
    if (error?.message?.includes('503') || error?.message?.includes('high demand')) {
      throw new Error('AI Model is currently busy due to high demand. Please wait a few seconds and try again.');
    }
    
    throw new Error('AI analysis failed. Please ensure your image is clear and try again.');
  }
};
