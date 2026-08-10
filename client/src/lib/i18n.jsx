import { createContext, useContext, useEffect, useState, useCallback } from 'react';

/* Nepali written the way a Kathmandu mechanic or car owner actually speaks.
   Loanwords everyone uses (ब्रेक, फिल्टर, इन्जिन) are kept rather than forced
   into formal Devanagari nobody says out loud. */

const en = {
  'nav.parts': 'Parts',
  'nav.how': 'How it works',
  'nav.shipping': 'Shipping',
  'nav.track': 'Track order',
  'nav.signin': 'Sign in',
  'nav.signout': 'Sign out',
  'nav.account': 'My account',
  'nav.orders': 'My orders',
  'search.placeholder': 'Search a part',
  'search.aria': 'Search parts',
  'common.cart': 'Cart',
  'common.loading': 'Loading…',
  'common.qty': 'Qty',
  'common.remove': 'remove',
  'common.home': 'Home',
  'common.back': 'Back to the shop',

  'stock.unknown': 'Availability on request',
  'part.priceOnRequest': 'Price on request',
  'pdp.fitYesTitle': 'Fits your vehicle',
  'pdp.fitYearTitle': 'Check the year',
  'pdp.fitYearBody': 'This part suits your model but a different year. Listed for:',
  'pdp.fitNoTitle': 'Does not fit your vehicle',
  'pdp.fitNoBody': 'This part is listed for:',
  'pdp.fitUnknownTitle': 'Fitment not confirmed',
  'pdp.fitUnknownBody': 'We have no compatibility data for this part. Message us your vehicle details before ordering.',
  'common.loadMore': 'Load more',
  'common.showLess': 'Show less',
  'list.moreCategories': 'More categories',
  'nav.menu': 'Menu',
  'vs.genuine': '100% Genuine',
  'vs.helpLead': 'Not sure of the engine?',
  'vs.helpBody': 'Check the plate under the bonnet, or send us a photo on WhatsApp and we will find it.',
  'vs.popularMakes': 'Popular carmakers',
  'vs.allMakes': 'All carmakers, A-Z',
  'hero.eyebrow': 'India to Nepal · genuine parts',
  'hero.title1': 'Genuine Indian car parts,',
  'hero.title2': 'landed in',
  'hero.title3': 'Nepal',
  'hero.lede': 'Search by part number, product name or vehicle. We buy from verified boodmo vendors, clear customs, and deliver to your door in Kathmandu or your district.',

  'mode.AIR': 'Air cargo',
  'mode.COURIER': 'Express courier',
  'mode.ROAD': 'Road transport',
  'mode.AIR.time': '3–5 days',
  'mode.COURIER.time': '5–7 days',
  'mode.ROAD.time': '10–15 days',
  'mode.AIR.note': 'Fastest. Best for small, urgent parts.',
  'mode.COURIER.note': 'Door to door with full tracking.',
  'mode.ROAD.note': 'Cheapest. Best for heavy items.',

  'vs.title': 'Find parts for your car',
  'vs.make': 'Make', 'vs.model': 'Model', 'vs.year': 'Year', 'vs.engine': 'Engine',
  'vs.chooseMake': 'Choose a make', 'vs.chooseModel': 'Choose a model',
  'vs.go': 'Show parts that fit',
  'vs.incomplete': 'Complete all four steps',
  'vs.ready': 'ready', 'vs.step': 'step', 'vs.of': 'of',
  'vs.help': 'Not sure of the engine? Check the plate under the bonnet, or send us a photo of your bluebook on WhatsApp and we will find it.',

  'home.catEyebrow': 'Catalogue',
  'home.catTitle': 'Browse by what broke',
  'home.seeAll': 'See everything',
  'home.promiseEyebrow': 'The price you see',
  'home.promiseTitle': 'Nothing gets added at your door.',
  'home.promiseBody': 'Importing a part into Nepal usually means an unclear price, a phone call about customs, and a bigger number than you agreed to. Every Vrijji price opens into a line-by-line list showing exactly what you are paying for. If a charge is not on that list, you do not pay it.',
  'home.promiseCta': 'See how a price is built',
  'home.popEyebrow': 'Moving fast',
  'home.popTitle': 'What Nepal is ordering',
  'home.stepsEyebrow': 'Order to doorstep',
  'home.stepsTitle': 'Four steps, two countries',
  'home.step1': 'You order',
  'home.step1b': 'Pick the part, pick how fast it travels, give us your ward and phone number.',
  'home.step2': 'We buy in India',
  'home.step2b': 'We place your order with our supplier the same day and it comes to our Delhi hub.',
  'home.step3': 'It crosses over',
  'home.step3b': 'Everything for your order ships together, clears customs, and enters Nepal.',
  'home.step4': 'You pay cash',
  'home.step4b': 'It reaches your address. Check it, then hand over the money.',

  'cat.brakes': 'Brakes', 'cat.brakes.b': 'Pads, discs, drums, calipers, fluid',
  'cat.filters': 'Filters', 'cat.filters.b': 'Oil, air, fuel, cabin',
  'cat.suspension': 'Suspension & Steering', 'cat.suspension.b': 'Shockers, bushes, links, arms',
  'cat.engine': 'Engine', 'cat.engine.b': 'Belts, gaskets, mounts, pumps',
  'cat.electrical': 'Electrical', 'cat.electrical.b': 'Alternators, sensors, coils, bulbs',
  'cat.cooling': 'Cooling & AC', 'cat.cooling.b': 'Radiators, fans, compressors',
  'cat.transmission': 'Clutch & Transmission', 'cat.transmission.b': 'Clutch kits, bearings, cables',
  'cat.body': 'Body & Lighting', 'cat.body.b': 'Mirrors, headlamps, bumpers, wipers',

  'list.all': 'All parts', 'list.allBlurb': 'Everything we can source from India, priced in Nepali rupees.',
  'list.allBtn': 'All',
  'list.sortDefault': 'Sort: default',
  'list.sortAsc': 'Price: low to high',
  'list.sortDesc': 'Price: high to low',
  'list.count': 'parts',
  'list.emptyTitle': 'Nothing here yet',
  'list.emptyBody': 'Try another category, or tell us the part and we will source it.',
  'list.fits': 'Fits',
  'search.title': 'Search', 'search.found': 'parts found', 'search.searching': 'Searching…',
  'search.noneTitle': 'No match for that',
  'search.noneBody': 'Try the part name on its own — brake pad, alternator, clutch.',
  'search.browse': 'Browse the catalogue',

  'stock.in': 'In stock', 'stock.low': 'Only', 'stock.lowSuffix': 'left', 'stock.out': 'Out of stock',
  'part.eta': 'd in India',

  'pdp.spec': 'Specification',
  'pdp.brand': 'Brand', 'pdp.category': 'Category', 'pdp.weight': 'Weight',
  'pdp.avail': 'Availability in India', 'pdp.availVal': 'days to our hub',
  'pdp.partNo': 'Part number', 'pdp.partNoVal': 'shown after supplier confirmation',
  'pdp.confirming': 'confirming',
  'pdp.alts': 'Same part, other brands',
  'pdp.related': 'Often bought together',
  'pdp.showBreakdown': '+ see price breakdown',
  'pdp.hideBreakdown': '– hide price breakdown',
  'pdp.add': 'Add to cart', 'pdp.added': 'Added to cart',
  'pdp.buy': 'Buy now, pay on delivery',
  'pdp.chooseAt': 'Choose at checkout',
  'pdp.fitsYour': 'Fits your',
  'pdp.notFoundTitle': 'We could not find that part',
  'pdp.notFoundBody': 'It may have been renamed or removed from the catalogue.',
  'pdp.backToCat': 'Back to the catalogue',

  'r.goods': 'Parts', 'r.freight': 'Shipping to Nepal', 'r.insurance': 'Insurance',
  'r.duty': 'Customs duty', 'r.vat': 'VAT', 'r.margin': 'Service fee',
  'co.blockHeavy': '{part} is over the {limit}kg limit for this service',
  'co.blockRestricted': '{part} cannot travel this way — dangerous goods rules',
  'r.rounding': 'Rounding',
  'r.total': 'You pay', 'r.pending': 'not yet applied',
  'r.note': 'Converted from the Indian price at 1.60 NPR to the rupee. Shipping, customs duty and VAT are not charged on this order yet — when they are, every one of them will appear on this list before you confirm.',

  'cart.title': 'Your cart',
  'cart.emptyTitle': 'Your cart is empty',
  'cart.emptyBody': 'Start with the part that brought you here.',
  'cart.browse': 'Browse the catalogue',
  'cart.total': 'Order total',
  'cart.continue': 'Continue to delivery',

  'co.crumb': 'Delivery',
  'co.title': 'Where is it going?',
  'co.addr': 'Delivery address',
  'co.name': 'Full name', 'co.phone': 'Mobile number',
  'co.province': 'Province', 'co.district': 'District',
  'co.muni': 'Municipality', 'co.ward': 'Ward number',
  'co.tole': 'Tole and nearest landmark',
  'co.alt': 'Second number (optional)',
  'co.altPh': 'Someone who can receive it',
  'co.chooseProvince': 'Choose province', 'co.chooseDistrict': 'Choose district',
  'co.chooseMuni': 'Choose municipality',
  'co.speed': 'How fast should it travel?',
  'co.freightNote': 'Shipping is not charged on this order. Once our freight rates are live, each option will show its own price here before you confirm.',
  'co.payment': 'Payment',
  'co.cod': 'Cash on delivery',
  'co.codNote': 'Pay the full amount when the part reaches you.',
  'co.place': 'Place order', 'co.placing': 'Placing your order…',
  'co.callNote1': 'We will call you on', 'co.callNote2': 'to confirm before we buy the part in India.',
  'co.yourNumber': 'your number',
  'co.incomplete': 'Fill in every delivery field so the rider can find you.',
  'co.emptyTitle': 'There is nothing to check out',
  'co.browse': 'Browse parts',

  'ord.crumb': 'Order',
  'ord.confirmed': 'Order confirmed',
  'ord.callNote1': 'We will call', 'ord.callNote2': 'to confirm before buying the part in India. Keep',
  'ord.callNote3': 'ready for the rider.',
  'ord.inIndia': 'In India', 'ord.inNepal': 'In Nepal',
  'ord.border': 'Border crossing',
  'ord.whatOrdered': 'What you ordered',
  'ord.deliverTo': 'Delivering to',
  'ord.notFoundTitle': 'No order with that number',
  'ord.notFoundBody': 'Check the number from your confirmation message.',
  'ord.tryAgain': 'Try again',
  'ord.s1': 'Order placed', 'ord.s1b': 'We have your order and will call to confirm.',
  'ord.s2': 'Buying in India', 'ord.s2b': 'Purchase order sent to our supplier.',
  'ord.s3': 'Supplier dispatched', 'ord.s3b': 'On its way to our Delhi hub.',
  'ord.s4': 'At our India hub', 'ord.s4b': 'Received, checked and weighed.',
  'ord.s5': 'Packed for export', 'ord.s5b': 'Documents prepared for customs.',
  'ord.s6': 'Crossing the border', 'ord.s6b': 'On the road or in the air.',
  'ord.s7': 'At Nepal customs', 'ord.s7b': 'Clearing formalities.',
  'ord.s8': 'Out for delivery', 'ord.s8b': 'A rider is bringing it to you.',
  'ord.s9': 'Delivered', 'ord.s9b': 'Received and paid.',

  'trk.eyebrow': 'Track an order',
  'trk.title': 'Where is my part?',
  'trk.lede': 'Enter the order number from your confirmation message.',
  'trk.label': 'Order number',
  'trk.btn': 'Track it',

  'auth.signinTitle': 'Welcome back',
  'auth.signinLede': 'Sign in to see your orders and saved vehicles.',
  'auth.signupTitle': 'Create your account',
  'auth.signupLede': 'Order once, and your address and vehicles are saved for next time.',
  'auth.name': 'Full name', 'auth.email': 'Email address', 'auth.password': 'Password',
  'auth.signin': 'Sign in', 'auth.signup': 'Create account',
  'auth.or': 'or', 'auth.google': 'Continue with Google',
  'auth.noAccount': 'New to Vrijji?', 'auth.hasAccount': 'Already have an account?',
  'auth.createOne': 'Create an account', 'auth.signinInstead': 'Sign in',
  'auth.pwHint': 'At least 8 characters.',
  'auth.googleOff': 'Google sign-in is not set up on this server yet.',
  'auth.working': 'One moment…',
  'auth.show': 'show', 'auth.hide': 'hide',
  'auth.whyEyebrow': 'Why an account helps',
  'auth.whyTitle': 'Order once. Never type your ward number again.',
  'auth.why1': 'Your garage', 'auth.why1b': 'Save every vehicle so parts are pre-filtered to fit.',
  'auth.why2': 'Your address', 'auth.why2b': 'Province, district, ward and tole, kept for next time.',
  'auth.why3': 'Your orders', 'auth.why3b': 'Track the India leg and the Nepal leg in one place.',
  'auth.why4': 'Faster reorders', 'auth.why4b': 'Filters and oil come around again. Buy them in two taps.',

  'ftr.tagline': 'Genuine spare parts from India, delivered to your ward in Nepal. One price, no surprises at the door.',
  'ftr.shop': 'Shop', 'ftr.ordering': 'Ordering', 'ftr.company': 'Company',
  'ftr.allParts': 'All parts', 'ftr.duties': 'Duties and taxes',
  'ftr.about': 'About Vrijji', 'ftr.call': 'Call us', 'ftr.wa': 'WhatsApp',
  'ftr.sourced': 'Sourced through boodmo.com, India',

  'nf.title': 'That page is not here',
  'nf.body': 'The link may be old, or the part may have moved.',
};

const ne = {
  'nav.parts': 'पार्ट्स',
  'nav.how': 'कसरी काम गर्छ',
  'nav.shipping': 'ढुवानी',
  'nav.track': 'अर्डर ट्र्याक',
  'nav.signin': 'साइन इन',
  'nav.signout': 'साइन आउट',
  'nav.account': 'मेरो खाता',
  'nav.orders': 'मेरा अर्डर',
  'search.placeholder': 'पार्ट खोज्नुहोस्',
  'search.aria': 'पार्ट खोज्नुहोस्',
  'common.cart': 'कार्ट',
  'common.loading': 'लोड हुँदै…',
  'common.qty': 'सङ्ख्या',
  'common.remove': 'हटाउनुहोस्',
  'common.home': 'गृहपृष्ठ',
  'common.back': 'पसलमा फर्कनुहोस्',

  'stock.unknown': 'उपलब्धता सोध्नुहोस्',
  'part.priceOnRequest': 'मूल्य सोध्नुहोस्',
  'pdp.fitYesTitle': 'तपाईंको गाडीमा मिल्छ',
  'pdp.fitYearTitle': 'वर्ष जाँच्नुहोस्',
  'pdp.fitYearBody': 'यो पार्ट तपाईंको मोडेलमा मिल्छ तर अर्को वर्षको लागि। सूचीबद्ध:',
  'pdp.fitNoTitle': 'तपाईंको गाडीमा मिल्दैन',
  'pdp.fitNoBody': 'यो पार्ट यी गाडीहरूको लागि हो:',
  'pdp.fitUnknownTitle': 'मिल्ने पुष्टि भएको छैन',
  'pdp.fitUnknownBody': 'यो पार्टको कम्प्याटिबिलिटी डाटा छैन। अर्डर गर्नुअघि गाडीको विवरण पठाउनुहोस्।',
  'common.loadMore': 'थप हेर्नुहोस्',
  'common.showLess': 'कम देखाउनुहोस्',
  'list.moreCategories': 'थप श्रेणीहरू',
  'nav.menu': 'मेनु',
  'vs.genuine': '१००% असली',
  'vs.helpLead': 'इन्जिन थाहा छैन?',
  'vs.helpBody': 'बोनेटमुनिको प्लेट हेर्नुहोस्, वा WhatsApp मा फोटो पठाउनुहोस् — हामी खोजिदिन्छौं।',
  'vs.popularMakes': 'लोकप्रिय कार निर्माता',
  'vs.allMakes': 'सबै कार निर्माता, अ-ज्ञ',
  'hero.eyebrow': 'भारतबाट नेपाल · असली पार्ट्स',
  'hero.title1': 'असली भारतीय कार पार्ट्स,',
  'hero.title2': 'सिधै',
  'hero.title3': 'नेपालमा',
  'hero.lede': 'पार्ट नम्बर, नाम वा गाडीबाट खोज्नुहोस्। हामी प्रमाणित boodmo विक्रेताबाट किन्छौं, भन्सार क्लियर गर्छौं, र काठमाडौं वा तपाईंको जिल्लामा घरैमा पुर्‍याउँछौं।',

  'mode.AIR': 'हवाई कार्गो',
  'mode.COURIER': 'एक्सप्रेस कुरियर',
  'mode.ROAD': 'सडक ढुवानी',
  'mode.AIR.time': '३–५ दिन',
  'mode.COURIER.time': '५–७ दिन',
  'mode.ROAD.time': '१०–१५ दिन',
  'mode.AIR.note': 'सबैभन्दा छिटो। साना र जरुरी पार्टका लागि।',
  'mode.COURIER.note': 'घरैसम्म, पूरा ट्र्याकिङसहित।',
  'mode.ROAD.note': 'सबैभन्दा सस्तो। गह्रौं सामानका लागि।',

  'vs.title': 'आफ्नो गाडीको पार्ट खोज्नुहोस्',
  'vs.make': 'कम्पनी', 'vs.model': 'मोडेल', 'vs.year': 'साल', 'vs.engine': 'इन्जिन',
  'vs.chooseMake': 'कम्पनी छान्नुहोस्', 'vs.chooseModel': 'मोडेल छान्नुहोस्',
  'vs.go': 'मिल्ने पार्ट्स हेर्नुहोस्',
  'vs.incomplete': 'चारै चरण पूरा गर्नुहोस्',
  'vs.ready': 'तयार', 'vs.step': 'चरण', 'vs.of': '/',
  'vs.help': 'इन्जिन थाहा छैन? बोनेटमुनिको प्लेट हेर्नुहोस्, वा ब्लुबुकको फोटो WhatsApp मा पठाउनुहोस् — हामी पत्ता लगाइदिन्छौं।',

  'home.catEyebrow': 'क्याटलग',
  'home.catTitle': 'के बिग्रियो, त्यही अनुसार खोज्नुहोस्',
  'home.seeAll': 'सबै हेर्नुहोस्',
  'home.promiseEyebrow': 'देखिएकै मूल्य',
  'home.promiseTitle': 'ढोकामा थप पैसा माग्दैनौं।',
  'home.promiseBody': 'नेपालमा पार्ट मगाउँदा प्रायः मूल्य अस्पष्ट हुन्छ, भन्सारको फोन आउँछ, र सुरुमा भनेभन्दा धेरै तिर्नुपर्छ। Vrijji को हरेक मूल्य खोल्दा एक-एक लाइन देखिन्छ — तपाईं केका लागि तिर्दै हुनुहुन्छ, सफा देखिन्छ। त्यो सूचीमा नभएको कुनै शुल्क तपाईंले तिर्नुपर्दैन।',
  'home.promiseCta': 'मूल्य कसरी बन्छ हेर्नुहोस्',
  'home.popEyebrow': 'धेरै बिक्ने',
  'home.popTitle': 'नेपालमा के धेरै मगाइन्छ',
  'home.stepsEyebrow': 'अर्डरदेखि ढोकासम्म',
  'home.stepsTitle': 'चार चरण, दुई देश',
  'home.step1': 'तपाईं अर्डर गर्नुहुन्छ',
  'home.step1b': 'पार्ट छान्नुहोस्, कति छिटो चाहिन्छ छान्नुहोस्, वडा र फोन नम्बर दिनुहोस्।',
  'home.step2': 'हामी भारतमा किन्छौं',
  'home.step2b': 'उही दिन आपूर्तिकर्तालाई अर्डर पठाउँछौं र सामान दिल्लीको हबमा आउँछ।',
  'home.step3': 'सीमा पार हुन्छ',
  'home.step3b': 'तपाईंको सबै सामान एकैसाथ पठाइन्छ, भन्सार क्लियर भई नेपाल छिर्छ।',
  'home.step4': 'नगदमा तिर्नुहोस्',
  'home.step4b': 'सामान घरमा आइपुग्छ। हेर्नुहोस्, अनि पैसा दिनुहोस्।',

  'cat.brakes': 'ब्रेक', 'cat.brakes.b': 'प्याड, डिस्क, ड्रम, क्यालिपर, फ्लुइड',
  'cat.filters': 'फिल्टर', 'cat.filters.b': 'तेल, हावा, इन्धन, केबिन',
  'cat.suspension': 'सस्पेन्सन र स्टेरिङ', 'cat.suspension.b': 'शकर, बुस, लिंक, आर्म',
  'cat.engine': 'इन्जिन', 'cat.engine.b': 'बेल्ट, ग्यास्केट, माउन्ट, पम्प',
  'cat.electrical': 'इलेक्ट्रिकल', 'cat.electrical.b': 'अल्टरनेटर, सेन्सर, कोइल, बल्ब',
  'cat.cooling': 'कुलिङ र एसी', 'cat.cooling.b': 'रेडिएटर, फ्यान, कम्प्रेसर',
  'cat.transmission': 'क्लच र ट्रान्समिसन', 'cat.transmission.b': 'क्लच किट, बेयरिङ, केबल',
  'cat.body': 'बडी र लाइट', 'cat.body.b': 'ऐना, हेडलाइट, बम्पर, वाइपर',

  'list.all': 'सबै पार्ट्स', 'list.allBlurb': 'भारतबाट ल्याउन सकिने सबै पार्ट, नेपाली रुपैयाँमा।',
  'list.allBtn': 'सबै',
  'list.sortDefault': 'क्रम: सामान्य',
  'list.sortAsc': 'मूल्य: कमदेखि बढी',
  'list.sortDesc': 'मूल्य: बढीदेखि कम',
  'list.count': 'पार्ट',
  'list.emptyTitle': 'यहाँ अहिले केही छैन',
  'list.emptyBody': 'अर्को श्रेणी हेर्नुहोस्, वा कुन पार्ट चाहिएको हो भन्नुहोस् — हामी ल्याइदिन्छौं।',
  'list.fits': 'मिल्छ',
  'search.title': 'खोज', 'search.found': 'पार्ट भेटियो', 'search.searching': 'खोज्दै…',
  'search.noneTitle': 'केही भेटिएन',
  'search.noneBody': 'पार्टको नाम मात्र लेखेर हेर्नुहोस् — ब्रेक प्याड, अल्टरनेटर, क्लच।',
  'search.browse': 'क्याटलग हेर्नुहोस्',

  'stock.in': 'स्टकमा छ', 'stock.low': 'बाँकी', 'stock.lowSuffix': 'मात्र', 'stock.out': 'स्टक सकियो',
  'part.eta': ' दिन भारतमा',

  'pdp.spec': 'विवरण',
  'pdp.brand': 'ब्रान्ड', 'pdp.category': 'श्रेणी', 'pdp.weight': 'तौल',
  'pdp.avail': 'भारतमा उपलब्धता', 'pdp.availVal': 'दिनमा हबसम्म',
  'pdp.partNo': 'पार्ट नम्बर', 'pdp.partNoVal': 'आपूर्तिकर्ताको स्वीकृतिपछि देखिनेछ',
  'pdp.confirming': 'यकिन गर्दै',
  'pdp.alts': 'उही पार्ट, अरू ब्रान्ड',
  'pdp.related': 'प्रायः सँगै किनिन्छ',
  'pdp.showBreakdown': '+ मूल्यको विवरण हेर्नुहोस्',
  'pdp.hideBreakdown': '– विवरण लुकाउनुहोस्',
  'pdp.add': 'कार्टमा हाल्नुहोस्', 'pdp.added': 'कार्टमा हालियो',
  'pdp.buy': 'अहिले किन्नुहोस्, डेलिभरीमा तिर्नुहोस्',
  'pdp.chooseAt': 'चेकआउटमा छान्नुहोस्',
  'pdp.fitsYour': 'तपाईंको',
  'pdp.notFoundTitle': 'त्यो पार्ट भेटिएन',
  'pdp.notFoundBody': 'नाम फेरिएको वा क्याटलगबाट हटाइएको हुनसक्छ।',
  'pdp.backToCat': 'क्याटलगमा फर्कनुहोस्',

  'r.goods': 'पार्ट्स', 'r.freight': 'नेपालसम्म ढुवानी', 'r.insurance': 'बीमा',
  'r.duty': 'भन्सार शुल्क', 'r.vat': 'भ्याट', 'r.margin': 'सेवा शुल्क',
  'co.blockHeavy': '{part} यो सेवाको {limit} के.जी. सीमाभन्दा बढी छ',
  'co.blockRestricted': '{part} यसरी पठाउन मिल्दैन — खतरनाक सामान नियम',
  'r.rounding': 'राउन्डिङ',
  'r.total': 'तिर्नुपर्ने', 'r.pending': 'अहिले लागू छैन',
  'r.note': 'भारतीय मूल्यबाट १ रुपैयाँ = १.६० नेरु का दरले परिवर्तन गरिएको। यो अर्डरमा ढुवानी, भन्सार र भ्याट अहिले लिइएको छैन — जब लिइन्छ, पुष्टि गर्नुअघि यही सूचीमा हरेक शुल्क देखिनेछ।',

  'cart.title': 'तपाईंको कार्ट',
  'cart.emptyTitle': 'कार्ट खाली छ',
  'cart.emptyBody': 'जुन पार्टका लागि आउनुभएको हो, त्यहीँबाट सुरु गर्नुहोस्।',
  'cart.browse': 'क्याटलग हेर्नुहोस्',
  'cart.total': 'कुल रकम',
  'cart.continue': 'ठेगाना भर्न जानुहोस्',

  'co.crumb': 'डेलिभरी',
  'co.title': 'कहाँ पुर्‍याउने?',
  'co.addr': 'डेलिभरी ठेगाना',
  'co.name': 'पूरा नाम', 'co.phone': 'मोबाइल नम्बर',
  'co.province': 'प्रदेश', 'co.district': 'जिल्ला',
  'co.muni': 'नगरपालिका', 'co.ward': 'वडा नम्बर',
  'co.tole': 'टोल र नजिकको चिनारी',
  'co.alt': 'अर्को नम्बर (वैकल्पिक)',
  'co.altPh': 'सामान लिन सक्ने अर्को व्यक्ति',
  'co.chooseProvince': 'प्रदेश छान्नुहोस्', 'co.chooseDistrict': 'जिल्ला छान्नुहोस्',
  'co.chooseMuni': 'नगरपालिका छान्नुहोस्',
  'co.speed': 'कति छिटो पुर्‍याउने?',
  'co.freightNote': 'यो अर्डरमा ढुवानी शुल्क लिइएको छैन। हाम्रा दर लागू भएपछि हरेक विकल्पको मूल्य पुष्टि गर्नुअघि यहीँ देखिनेछ।',
  'co.payment': 'भुक्तानी',
  'co.cod': 'डेलिभरीमा नगद',
  'co.codNote': 'सामान हात परेपछि पूरा रकम तिर्नुहोस्।',
  'co.place': 'अर्डर गर्नुहोस्', 'co.placing': 'अर्डर हुँदै…',
  'co.callNote1': 'भारतमा पार्ट किन्नुअघि हामी', 'co.callNote2': 'मा फोन गरेर पक्का गर्नेछौं।',
  'co.yourNumber': 'तपाईंको नम्बर',
  'co.incomplete': 'डेलिभरीका सबै विवरण भर्नुहोस्, नत्र सामान पुर्‍याउन गाह्रो हुन्छ।',
  'co.emptyTitle': 'चेकआउट गर्न केही छैन',
  'co.browse': 'पार्ट्स हेर्नुहोस्',

  'ord.crumb': 'अर्डर',
  'ord.confirmed': 'अर्डर पक्का भयो',
  'ord.callNote1': 'भारतमा पार्ट किन्नुअघि हामी', 'ord.callNote2': 'मा फोन गर्नेछौं। तयार राख्नुहोस्',
  'ord.callNote3': 'सामान ल्याउने व्यक्तिलाई दिनका लागि।',
  'ord.inIndia': 'भारतमा', 'ord.inNepal': 'नेपालमा',
  'ord.border': 'सीमा नाका',
  'ord.whatOrdered': 'तपाईंले अर्डर गरेको',
  'ord.deliverTo': 'पुर्‍याउने ठेगाना',
  'ord.notFoundTitle': 'त्यो नम्बरको अर्डर छैन',
  'ord.notFoundBody': 'पुष्टि सन्देशमा आएको नम्बर हेर्नुहोस्।',
  'ord.tryAgain': 'फेरि प्रयास गर्नुहोस्',
  'ord.s1': 'अर्डर प्राप्त', 'ord.s1b': 'अर्डर आयो, पक्का गर्न फोन गर्नेछौं।',
  'ord.s2': 'भारतमा किन्दै', 'ord.s2b': 'आपूर्तिकर्तालाई अर्डर पठाइयो।',
  'ord.s3': 'विक्रेताले पठायो', 'ord.s3b': 'दिल्लीको हबतर्फ बाटोमा।',
  'ord.s4': 'हाम्रो भारत हबमा', 'ord.s4b': 'प्राप्त, जाँच र तौल भयो।',
  'ord.s5': 'निर्यातका लागि प्याक', 'ord.s5b': 'भन्सारका कागजात तयार।',
  'ord.s6': 'सीमा पार गर्दै', 'ord.s6b': 'सडक वा हवाई मार्गमा।',
  'ord.s7': 'नेपाल भन्सारमा', 'ord.s7b': 'प्रक्रिया मिलाउँदै।',
  'ord.s8': 'डेलिभरीमा निस्कियो', 'ord.s8b': 'तपाईंकहाँ ल्याउँदै।',
  'ord.s9': 'पुर्‍याइयो', 'ord.s9b': 'प्राप्त भयो र भुक्तानी भयो।',

  'trk.eyebrow': 'अर्डर ट्र्याक',
  'trk.title': 'मेरो पार्ट कहाँ छ?',
  'trk.lede': 'पुष्टि सन्देशमा आएको अर्डर नम्बर हाल्नुहोस्।',
  'trk.label': 'अर्डर नम्बर',
  'trk.btn': 'ट्र्याक गर्नुहोस्',

  'auth.signinTitle': 'फेरि स्वागत छ',
  'auth.signinLede': 'आफ्ना अर्डर र सुरक्षित गाडी हेर्न साइन इन गर्नुहोस्।',
  'auth.signupTitle': 'खाता खोल्नुहोस्',
  'auth.signupLede': 'एकपटक अर्डर गर्नुहोस्, ठेगाना र गाडी अर्को पटकका लागि सुरक्षित हुन्छ।',
  'auth.name': 'पूरा नाम', 'auth.email': 'इमेल ठेगाना', 'auth.password': 'पासवर्ड',
  'auth.signin': 'साइन इन', 'auth.signup': 'खाता खोल्नुहोस्',
  'auth.or': 'वा', 'auth.google': 'Google बाट जारी राख्नुहोस्',
  'auth.noAccount': 'Vrijji मा नयाँ हुनुहुन्छ?', 'auth.hasAccount': 'पहिले नै खाता छ?',
  'auth.createOne': 'खाता खोल्नुहोस्', 'auth.signinInstead': 'साइन इन गर्नुहोस्',
  'auth.pwHint': 'कम्तीमा ८ अक्षर।',
  'auth.googleOff': 'यो सर्भरमा Google साइन इन अझै मिलाइएको छैन।',
  'auth.working': 'एकछिन…',
  'auth.show': 'देखाउनु', 'auth.hide': 'लुकाउनु',
  'auth.whyEyebrow': 'खाता किन चाहिन्छ',
  'auth.whyTitle': 'एकपटक अर्डर गर्नुहोस्। फेरि वडा नम्बर लेख्नु पर्दैन।',
  'auth.why1': 'तपाईंको ग्यारेज', 'auth.why1b': 'गाडी सुरक्षित राख्नुहोस्, मिल्ने पार्ट मात्र देखिन्छ।',
  'auth.why2': 'तपाईंको ठेगाना', 'auth.why2b': 'प्रदेश, जिल्ला, वडा र टोल अर्को पटकका लागि सुरक्षित।',
  'auth.why3': 'तपाईंका अर्डर', 'auth.why3b': 'भारत र नेपाल दुवै चरण एकै ठाउँमा ट्र्याक गर्नुहोस्।',
  'auth.why4': 'छिटो पुन: अर्डर', 'auth.why4b': 'फिल्टर र तेल फेरि चाहिन्छ। दुई ट्यापमा किन्नुहोस्।',

  'ftr.tagline': 'भारतबाट असली पार्ट्स, तपाईंको वडासम्म। एउटै मूल्य, ढोकामा कुनै अनपेक्षित शुल्क छैन।',
  'ftr.shop': 'पसल', 'ftr.ordering': 'अर्डर', 'ftr.company': 'कम्पनी',
  'ftr.allParts': 'सबै पार्ट्स', 'ftr.duties': 'भन्सार र कर',
  'ftr.about': 'Vrijji बारे', 'ftr.call': 'फोन गर्नुहोस्', 'ftr.wa': 'WhatsApp',
  'ftr.sourced': 'boodmo.com, भारत मार्फत',

  'nf.title': 'यो पृष्ठ छैन',
  'nf.body': 'लिङ्क पुरानो भएको वा पार्ट सारिएको हुनसक्छ।',
};

/* Catalogue part names arrive from the supplier in English. This maps the
   ones we carry; anything unmapped falls through to the English name. */
const PART_NAMES_NE = {
  'Front Brake Pad Set': 'अगाडिको ब्रेक प्याड सेट',
  'Rear Brake Shoe Set': 'पछाडिको ब्रेक सु सेट',
  'Front Brake Disc Rotor': 'अगाडिको ब्रेक डिस्क रोटर',
  'Brake Master Cylinder': 'ब्रेक मास्टर सिलिन्डर',
  'Engine Oil Filter': 'इन्जिन तेल फिल्टर',
  'Air Filter Element': 'एयर फिल्टर',
  'Fuel Filter Assembly': 'फ्युल फिल्टर',
  'Cabin AC Filter': 'केबिन एसी फिल्टर',
  'Front Shock Absorber': 'अगाडिको शक अब्जर्बर',
  'Rear Shock Absorber': 'पछाडिको शक अब्जर्बर',
  'Lower Control Arm': 'लोअर कन्ट्रोल आर्म',
  'Stabiliser Link Rod': 'स्टेबिलाइजर लिंक रड',
  'Tie Rod End': 'टाई रड एन्ड',
  'Timing Belt Kit': 'टाइमिङ बेल्ट किट',
  'Cylinder Head Gasket': 'सिलिन्डर हेड ग्यास्केट',
  'Engine Mounting': 'इन्जिन माउन्टिङ',
  'Water Pump Assembly': 'वाटर पम्प',
  'Alternator Assembly': 'अल्टरनेटर',
  'Starter Motor': 'स्टार्टर मोटर',
  'Ignition Coil': 'इग्निसन कोइल',
  'Oxygen Sensor': 'अक्सिजन सेन्सर',
  'Headlamp Bulb Pair H4': 'हेडल्याम्प बल्ब जोडी H4',
  'Radiator Assembly': 'रेडिएटर',
  'Radiator Cooling Fan': 'रेडिएटर कुलिङ फ्यान',
  'AC Compressor': 'एसी कम्प्रेसर',
  'Thermostat Valve': 'थर्मोस्ट्याट भल्भ',
  'Clutch Kit 3-Piece': 'क्लच किट (३ पिस)',
  'Clutch Release Bearing': 'क्लच रिलिज बेयरिङ',
  'Wheel Bearing Kit': 'ह्वील बेयरिङ किट',
  'Side Rear View Mirror': 'साइड मिरर',
  'Headlamp Assembly': 'हेडल्याम्प',
  'Front Bumper Cover': 'अगाडिको बम्पर',
  'Wiper Blade Pair': 'वाइपर ब्लेड जोडी',
  'Tail Lamp Assembly': 'टेल ल्याम्प',
};

const DICT = { en, ne };
const I18nCtx = createContext(null);
const KEY = 'vrijji.lang';

export function I18nProvider({ children }) {
  const [lang, setLang] = useState(() => {
    try { return localStorage.getItem(KEY) === 'ne' ? 'ne' : 'en'; } catch { return 'en'; }
  });

  useEffect(() => {
    try { localStorage.setItem(KEY, lang); } catch {}
    document.documentElement.lang = lang;
    fetch('/api/auth/locale', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ locale: lang }),
    }).catch(() => {});
  }, [lang]);

  // Missing keys fall back to English, then to the key itself — so a gap is
  // visible in development rather than rendering blank.
  const t = useCallback((key) => DICT[lang]?.[key] ?? en[key] ?? key, [lang]);

  // The mock catalogue uses slug ids ("brakes") that have translations. boodmo
  // uses numeric ids ("4328") that never will, and t() returns the key itself
  // when a translation is missing — which is why categories rendered as
  // "cat.4328". So: translate when a translation exists, otherwise fall back to
  // the name the catalogue gave us.
  const hasKey = useCallback((key) => Boolean(DICT[lang]?.[key] ?? en[key]), [lang]);

  const tCat = useCallback(
    (idOrCat) => {
      const cat = typeof idOrCat === 'object' && idOrCat !== null ? idOrCat : null;
      const id = cat ? cat.id : idOrCat;
      const key = 'cat.' + id;
      if (hasKey(key)) return t(key);
      return cat?.name || String(id ?? '');
    },
    [t, hasKey]
  );

  const tCatBlurb = useCallback(
    (idOrCat) => {
      const cat = typeof idOrCat === 'object' && idOrCat !== null ? idOrCat : null;
      const id = cat ? cat.id : idOrCat;
      const key = 'cat.' + id + '.b';
      if (hasKey(key)) return t(key);
      // A supplier category has no blurb; say nothing rather than "cat.4328.b".
      return '';
    },
    [t, hasKey]
  );
  const tPart = useCallback(
    (name) => (lang === 'ne' ? PART_NAMES_NE[name] || name : name),
    [lang]
  );
  const modes = ['AIR', 'COURIER', 'ROAD'].map((id) => ({
    id,
    name: t('mode.' + id),
    time: t('mode.' + id + '.time'),
    note: t('mode.' + id + '.note'),
  }));

  return (
    <I18nCtx.Provider value={{ lang, setLang, t, tCat, tCatBlurb, tPart, modes }}>
      {children}
    </I18nCtx.Provider>
  );
}

export const useI18n = () => useContext(I18nCtx);
