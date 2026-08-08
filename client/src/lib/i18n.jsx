import { createContext, useContext, useEffect, useState, useCallback } from 'react';

/* Nepali strings written for a mechanic or car owner, not translated
   word-for-word from the English. Where a Devanagari phrase would be
   unnatural, the loanword everyone actually says is kept. */
const DICT = {
  en: {
    'nav.parts': 'Parts',
    'nav.how': 'How it works',
    'nav.shipping': 'Shipping',
    'nav.track': 'Track order',
    'nav.signin': 'Sign in',
    'nav.signout': 'Sign out',
    'nav.account': 'My account',
    'nav.orders': 'My orders',
    'search.placeholder': 'Search a part — brake pad, filter, alternator',

    'hero.eyebrow': 'India to Nepal · genuine parts',
    'hero.title1': 'Genuine Indian car parts,',
    'hero.title2': 'landed in',
    'hero.title3': 'Nepal',
    'hero.lede': 'Search by part number, product name or vehicle. We buy from verified boodmo vendors, clear customs, and deliver to your door in Kathmandu or your district.',

    'vs.title': 'Find parts for your car',
    'vs.make': 'Make', 'vs.model': 'Model', 'vs.year': 'Year', 'vs.engine': 'Engine',
    'vs.chooseMake': 'Choose a make', 'vs.chooseModel': 'Choose a model',
    'vs.go': 'Show parts that fit', 'vs.incomplete': 'Complete all four steps',
    'vs.ready': 'ready', 'vs.step': 'step',

    'auth.signinTitle': 'Welcome back',
    'auth.signinLede': 'Sign in to see your orders and saved vehicles.',
    'auth.signupTitle': 'Create your account',
    'auth.signupLede': 'Order once, and your address and vehicles are saved for next time.',
    'auth.name': 'Full name',
    'auth.email': 'Email address',
    'auth.password': 'Password',
    'auth.signin': 'Sign in',
    'auth.signup': 'Create account',
    'auth.or': 'or',
    'auth.google': 'Continue with Google',
    'auth.noAccount': 'New to Vrijji?',
    'auth.hasAccount': 'Already have an account?',
    'auth.createOne': 'Create an account',
    'auth.signinInstead': 'Sign in',
    'auth.pwHint': 'At least 8 characters.',
    'auth.googleOff': 'Google sign-in is not set up on this server yet.',
    'auth.working': 'One moment…',

    'common.cart': 'Cart',
  },
  ne: {
    'nav.parts': 'पार्ट्स',
    'nav.how': 'कसरी काम गर्छ',
    'nav.shipping': 'ढुवानी',
    'nav.track': 'अर्डर ट्र्याक',
    'nav.signin': 'साइन इन',
    'nav.signout': 'साइन आउट',
    'nav.account': 'मेरो खाता',
    'nav.orders': 'मेरा अर्डरहरू',
    'search.placeholder': 'पार्ट खोज्नुहोस् — ब्रेक प्याड, फिल्टर, अल्टरनेटर',

    'hero.eyebrow': 'भारतबाट नेपाल · असली पार्ट्स',
    'hero.title1': 'असली भारतीय कार पार्ट्स,',
    'hero.title2': 'सिधै',
    'hero.title3': 'नेपालमा',
    'hero.lede': 'पार्ट नम्बर, नाम वा गाडीबाट खोज्नुहोस्। हामी प्रमाणित boodmo विक्रेताबाट किन्छौं, भन्सार क्लियर गर्छौं, र काठमाडौं वा तपाईंको जिल्लामा घरैमा पुर्‍याउँछौं।',

    'vs.title': 'आफ्नो गाडीको पार्ट खोज्नुहोस्',
    'vs.make': 'कम्पनी', 'vs.model': 'मोडेल', 'vs.year': 'साल', 'vs.engine': 'इन्जिन',
    'vs.chooseMake': 'कम्पनी छान्नुहोस्', 'vs.chooseModel': 'मोडेल छान्नुहोस्',
    'vs.go': 'मिल्ने पार्ट्स हेर्नुहोस्', 'vs.incomplete': 'चारै चरण पूरा गर्नुहोस्',
    'vs.ready': 'तयार', 'vs.step': 'चरण',

    'auth.signinTitle': 'फेरि स्वागत छ',
    'auth.signinLede': 'आफ्ना अर्डर र सुरक्षित गाडीहरू हेर्न साइन इन गर्नुहोस्।',
    'auth.signupTitle': 'खाता खोल्नुहोस्',
    'auth.signupLede': 'एकपटक अर्डर गर्नुहोस्, ठेगाना र गाडी अर्को पटकका लागि सुरक्षित हुन्छ।',
    'auth.name': 'पूरा नाम',
    'auth.email': 'इमेल ठेगाना',
    'auth.password': 'पासवर्ड',
    'auth.signin': 'साइन इन',
    'auth.signup': 'खाता खोल्नुहोस्',
    'auth.or': 'वा',
    'auth.google': 'Google बाट जारी राख्नुहोस्',
    'auth.noAccount': 'Vrijji मा नयाँ हुनुहुन्छ?',
    'auth.hasAccount': 'पहिले नै खाता छ?',
    'auth.createOne': 'खाता खोल्नुहोस्',
    'auth.signinInstead': 'साइन इन गर्नुहोस्',
    'auth.pwHint': 'कम्तीमा ८ अक्षर।',
    'auth.googleOff': 'यो सर्भरमा Google साइन इन अझै मिलाइएको छैन।',
    'auth.working': 'एकछिन…',

    'common.cart': 'कार्ट',
  },
};

const I18nCtx = createContext(null);
const KEY = 'vrijji.lang';

export function I18nProvider({ children }) {
  const [lang, setLang] = useState(() => {
    try { return localStorage.getItem(KEY) === 'ne' ? 'ne' : 'en'; } catch { return 'en'; }
  });

  useEffect(() => {
    try { localStorage.setItem(KEY, lang); } catch {}
    document.documentElement.lang = lang === 'ne' ? 'ne' : 'en';
    // Persist to the account when signed in; harmless no-op when not.
    fetch('/api/auth/locale', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ locale: lang }),
    }).catch(() => {});
  }, [lang]);

  // Falls back to English, then to the key itself, so a missing string is
  // visible in development rather than rendering as blank.
  const t = useCallback(
    (key) => DICT[lang]?.[key] ?? DICT.en[key] ?? key,
    [lang]
  );

  return (
    <I18nCtx.Provider value={{ lang, setLang, t }}>{children}</I18nCtx.Provider>
  );
}

export const useI18n = () => useContext(I18nCtx);
