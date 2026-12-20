export type SupportedLocale = 'en' | 'kn' | 'hi' | 'ta';

export interface LocalizedSeoLanding {
  locale: SupportedLocale;
  htmlLang: string;
  label: string;
  nativeLabel: string;
  path: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  ctaText: string;
  highlights: string[];
  faqs: { q: string; a: string }[];
}

export const MULTILINGUAL_SEO_PAGES: Record<Exclude<SupportedLocale, 'en'>, LocalizedSeoLanding> = {
  kn: {
    locale: 'kn',
    htmlLang: 'kn',
    label: 'Kannada',
    nativeLabel: 'ಕನ್ನಡ',
    path: '/kn',
    title: "ಬೆಂಗಳೂರಿನಲ್ಲಿ ಬೈಕ್ ಮತ್ತು ಇವಿ ಸ್ಕೂಟರ್ ಬಾಡಿಗೆ | RoAd RoBo's",
    description: "ಬೆಂಗಳೂರಿನಲ್ಲಿ ಗಂಟೆ, ದಿನ, ವಾರ ಮತ್ತು ತಿಂಗಳ ಲೆಕ್ಕದಲ್ಲಿ ಇವಿ ಮತ್ತು ಪೆಟ್ರೋಲ್ ಬೈಕ್ ಬಾಡಿಗೆ ಪಡೆಯಿರಿ. ಸ್ವಿಗ್ಗಿ, ಜೊಮ್ಯಾಟೊ ರೈಡರ್‌ಗಳಿಗೆ ಮತ್ತು ದೈನಂದಿನ ಪ್ರಯಾಣಕ್ಕೆ ಉತ್ತಮ ಆಯ್ಕೆ.",
    h1: 'ಬೆಂಗಳೂರಿನಲ್ಲಿ ಇವಿ ಮತ್ತು ಪೆಟ್ರೋಲ್ ಬೈಕ್ ಬಾಡಿಗೆ',
    intro: 'ಬಾಬುಸಪಾಳ್ಯ, ಶಿವಾಜಿನಗರ, ಕೋರಮಂಗಲ ಮತ್ತು ಬೆಂಗಳೂರಿನ ಪ್ರಮುಖ ಕೇಂದ್ರಗಳಿಂದ ತಕ್ಷಣವೇ ಇವಿ ಸ್ಕೂಟರ್ ಅಥವಾ ಪೆಟ್ರೋಲ್ ಬೈಕ್ ಬುಕ್ ಮಾಡಿ.',
    ctaText: 'ಬೈಕ್‌ಗಳನ್ನು ನೋಡಿ',
    highlights: [
      'ಗಂಟೆಗೆ ₹45 ರಿಂದ ಪಾರದರ್ಶಕ ಬಾಡಿಗೆ ದರಗಳು',
      'ದೈನಂದಿನ ಪ್ರಯಾಣ ಮತ್ತು ಡೆಲಿವರಿ ರೈಡರ್‌ಗಳಿಗೆ ವಾರ/ತಿಂಗಳ ಪ್ಲಾನ್',
      'ಪ್ರತಿ ಬುಕಿಂಗ್‌ನೊಂದಿಗೆ ಉಚಿತ ಹೆಲ್ಮೆಟ್ ಮತ್ತು 24/7 ರೋಡ್ ಸಪೋರ್ಟ್',
    ],
    faqs: [
      { q: 'ಬೆಂಗಳೂರಿನಲ್ಲಿ ಇವಿ ಸ್ಕೂಟರ್ ಬಾಡಿಗೆಗೆ ಲಭ್ಯವಿದೆಯೇ?', a: 'ಹೌದು, Zelio Eeva E ಮತ್ತು Ather 450X ಇವಿ ಸ್ಕೂಟರ್‌ಗಳು ದಿನ, ವಾರ ಮತ್ತು ತಿಂಗಳ ಪ್ಲಾನ್‌ಗಳಲ್ಲಿ ಲಭ್ಯವಿವೆ.' },
    ],
  },
  hi: {
    locale: 'hi',
    htmlLang: 'hi',
    label: 'Hindi',
    nativeLabel: 'हिन्दी',
    path: '/hi',
    title: "बेंगलुरु में बाइक और ईवी स्कूटर किराए पर लें | RoAd RoBo's",
    description: "बेंगलुरु में प्रति घंटे, दैनिक, साप्ताहिक और मासिक ईवी और पेट्रोल बाइक रेंटल। ऑफिस जाने वालों और डिलीवरी पार्टनर्स के लिए किफायती प्लान।",
    h1: 'बेंगलुरु में ईवी और पेट्रोल बाइक रेंटल',
    intro: 'बाबुसापल्या, शिवाजीनगर, कोरमंगला और बेंगलुरु के अन्य हब से तुरंत ईवी स्कूटर या पेट्रोल बाइक बुक करें।',
    ctaText: 'उपलब्ध बाइक देखें',
    highlights: [
      '₹45/घंटा से शुरू होने वाले पारदर्शी किराए',
      'डिलीवरी राइडर्स और डेली कम्यूटर्स के लिए साप्ताहिक व मासिक प्लान',
      'मुफ़्त हेलमेट और 24/7 रोडसाइड सहायता शामिल',
    ],
    faqs: [
      { q: 'क्या डिलीवरी राइडर्स के लिए मासिक बाइक रेंटल उपलब्ध है?', a: 'हाँ, आप बिना किसी छुपी फीस के साप्ताहिक और मासिक ईवी व पेट्रोल बाइक प्लान बुक कर सकते हैं।' },
    ],
  },
  ta: {
    locale: 'ta',
    htmlLang: 'ta',
    label: 'Tamil',
    nativeLabel: 'தமிழ்',
    path: '/ta',
    title: "பெங்களூருவில் பைக் மற்றும் இவி ஸ்கூட்டர் வாடகை | RoAd RoBo's",
    description: "பெங்களூருவில் மணிநேர, தினசரி, வாராந்திர மற்றும் மாதாந்திர இவி & பெட்ரோல் பைக் வாடகை. அலுவலக பயணிகள் மற்றும் டெலிவரி ரைடர்களுக்கான சிறந்த திட்டங்கள்.",
    h1: 'பெங்களூருவில் இவி மற்றும் பெட்ரோல் பைக் வாடகை',
    intro: 'பாபுசபால்யா, சிவாஜிநகர், கோரமங்களா மற்றும் பெங்களூரு மையங்களில் இருந்து உடனடியாக பைக் அல்லது இவி ஸ்கூட்டர் முன்பதிவு செய்யுங்கள்.',
    ctaText: 'பைக்குகளைப் பார்க்க',
    highlights: [
      'மணிக்கு ₹45 முதல் வெளிப்படையான கட்டணங்கள்',
      'வாராந்திர மற்றும் மாதாந்திர டெலிவரி & பயணத் திட்டங்கள்',
      'ஒவ்வொரு முன்பதிவிலும் இலவச ஹெல்மெட் மற்றும் 24/7 உதவி',
    ],
    faqs: [
      { q: 'பெங்களூருவில் இவி மற்றும் பெட்ரோல் பைக்குகள் இரண்டும் கிடைக்குமா?', a: 'ஆம், Zelio Eeva E, Ather 450X, Activa, Jupiter மற்றும் Classic 350 போன்ற மாடல்கள் கிடைக்கின்றன.' },
    ],
  },
};

export const getLocalizedSeoByPath = (pathname: string): LocalizedSeoLanding | null => {
  const clean = (pathname || '/').toLowerCase().replace(/\/$/, '') || '/';
  if (clean === '/kn') return MULTILINGUAL_SEO_PAGES.kn;
  if (clean === '/hi') return MULTILINGUAL_SEO_PAGES.hi;
  if (clean === '/ta') return MULTILINGUAL_SEO_PAGES.ta;
  return null;
};
