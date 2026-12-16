const { dbAll, withTransaction } = require('./db');

const DEFAULT_SETTINGS = {
  store_name: 'Yug Provision',
  store_name_hi: 'युग प्रोविज़न',
  tagline: "Jobat's #1 Kirana & Doorstep Grocery Store",
  city: 'Jobat, Dist. Alirajpur (MP) - 457990',
  address: 'Main Market, Jawahar Marg, Jobat, MP 457990',
  phone: '9876543210',
  whatsapp: '919876543210',
  upi_id: 'yugprovision@upi',
  store_open: '1',
  open_hours: '7:30 AM – 10:00 PM (Daily)',
  free_delivery_above: '299',
  default_delivery_fee: '20',
  delivery_promise: '20-30 Min Express Delivery in Jobat',
  delivery_partner_name: 'Raju Bhai (Yug Express)',
  delivery_partner_phone: '9876500000',
  announcement: 'Free Doorstep Delivery in Jobat on orders above ₹299 • Use code JOBAT50 for ₹50 OFF!',
  wa_auto_mode: 'popup',
  wa_popup_on_update: '1',
  wa_webhook_url: '',
  wa_cloud_phone_id: '',
  wa_cloud_token: '',
  admin_pin: '1234',
};

const CATEGORIES = [
  { name: 'Atta, Rice & Dal', name_hi: 'आटा, चावल, दाल', slug: 'atta-rice-dal', icon: '🌾', color: '#fef3c7', sort_order: 1 },
  { name: 'Oil, Ghee & Masala', name_hi: 'तेल, घी, मसाले', slug: 'oil-ghee-masala', icon: '🫙', color: '#ffedd5', sort_order: 2 },
  { name: 'Dairy, Bread & Eggs', name_hi: 'दूध, दही, ब्रेड', slug: 'dairy-bread', icon: '🥛', color: '#dbeafe', sort_order: 3 },
  { name: 'Snacks & Biscuits', name_hi: 'नमकीन, बिस्कुट', slug: 'snacks-biscuits', icon: '🍪', color: '#fce7f3', sort_order: 4 },
  { name: 'Tea, Coffee & Drinks', name_hi: 'चाय, कॉफी, कोल्ड ड्रिंक', slug: 'tea-drinks', icon: '☕', color: '#ede9fe', sort_order: 5 },
  { name: 'Sugar, Salt & Dry Fruits', name_hi: 'चीनी, नमक, मेवे', slug: 'sugar-salt-dryfruits', icon: '🥜', color: '#ecfccb', sort_order: 6 },
  { name: 'Personal Care & Bath', name_hi: 'साबुन, शैम्पू, केयर', slug: 'personal-care', icon: '🧴', color: '#cffafe', sort_order: 7 },
  { name: 'Cleaning & Laundry', name_hi: 'सर्फ, सफाई, बर्तन', slug: 'cleaning-laundry', icon: '🫧', color: '#e0f2fe', sort_order: 8 },
  { name: 'Pooja & Festive Needs', name_hi: 'पूजा सामग्री', slug: 'pooja-festive', icon: '🪔', color: '#fef9c3', sort_order: 9 },
  { name: 'Monthly Rashan Combos', name_hi: 'मंथली राशन कॉम्बो', slug: 'combos', icon: '📦', color: '#dcfce7', sort_order: 10 },
];

const SUBCATEGORIES = [
  // Snacks & Biscuits (high product volume)
  { category_slug: 'snacks-biscuits', name: 'Chips & Wafers', name_hi: 'चिप्स और वेफर्स', slug: 'chips-wafers', icon: '🥔', sort_order: 1 },
  { category_slug: 'snacks-biscuits', name: 'Kurkure, Puffs & Nachos', name_hi: 'कुरकुरे, पफ्स और नाचोज़', slug: 'kurkure-crunchies', icon: '🌽', sort_order: 2 },
  { category_slug: 'snacks-biscuits', name: 'Namkeen, Sev & Makhana', name_hi: 'नमकीन, सेव और मखाना', slug: 'namkeen-bhujia', icon: '🥨', sort_order: 3 },
  { category_slug: 'snacks-biscuits', name: 'Biscuits & Cookies', name_hi: 'बिस्कुट और कुकीज़', slug: 'biscuits-cookies', icon: '🍪', sort_order: 4 },
  { category_slug: 'snacks-biscuits', name: 'Noodles & Quick Bites', name_hi: 'मैगी और नूडल्स', slug: 'noodles-pasta', icon: '🍜', sort_order: 5 },
  { category_slug: 'snacks-biscuits', name: 'Snack & Drink Combos', name_hi: 'स्नैक और ड्रिंक कॉम्बो', slug: 'snack-combos', icon: '🎁', sort_order: 6 },

  // Atta, Rice & Dal
  { category_slug: 'atta-rice-dal', name: 'Atta, Besan & Flours', name_hi: 'आटा और बेसन', slug: 'atta-flours', icon: '🌾', sort_order: 1 },
  { category_slug: 'atta-rice-dal', name: 'Rice & Poha', name_hi: 'चावल और पोहा', slug: 'rice-poha', icon: '🍚', sort_order: 2 },
  { category_slug: 'atta-rice-dal', name: 'Dal & Pulses', name_hi: 'दालें', slug: 'dal-pulses', icon: '🫘', sort_order: 3 },

  // Oil, Ghee & Masala
  { category_slug: 'oil-ghee-masala', name: 'Cooking Oils', name_hi: 'कुकिंग ऑयल', slug: 'cooking-oils', icon: '🫙', sort_order: 1 },
  { category_slug: 'oil-ghee-masala', name: 'Pure Ghee', name_hi: 'शुद्ध घी', slug: 'pure-ghee', icon: '🧈', sort_order: 2 },
  { category_slug: 'oil-ghee-masala', name: 'Spices & Masala', name_hi: 'मसाले', slug: 'spices-masala', icon: '🌶️', sort_order: 3 },

  // Dairy, Bread & Eggs
  { category_slug: 'dairy-bread', name: 'Milk & Dahi', name_hi: 'दूध और दही', slug: 'milk-curd', icon: '🥛', sort_order: 1 },
  { category_slug: 'dairy-bread', name: 'Butter, Paneer & Cheese', name_hi: 'बटर और पनीर', slug: 'butter-paneer', icon: '🧀', sort_order: 2 },
  { category_slug: 'dairy-bread', name: 'Bread & Bakery', name_hi: 'ब्रेड और बन', slug: 'bread-bakery', icon: '🍞', sort_order: 3 },

  // Tea, Coffee & Drinks
  { category_slug: 'tea-drinks', name: 'Tea & Coffee', name_hi: 'चाय और कॉफी', slug: 'tea-coffee', icon: '☕', sort_order: 1 },
  { category_slug: 'tea-drinks', name: 'Cold Drinks & Juices', name_hi: 'कोल्ड ड्रिंक और जूस', slug: 'cold-drinks-juices', icon: '🥤', sort_order: 2 },
  { category_slug: 'tea-drinks', name: 'Health Drinks', name_hi: 'हेल्थ ड्रिंक्स', slug: 'health-drinks', icon: '🥣', sort_order: 3 },

  // Sugar, Salt & Dry Fruits
  { category_slug: 'sugar-salt-dryfruits', name: 'Sugar, Salt & Jaggery', name_hi: 'चीनी, नमक और गुड़', slug: 'sugar-salt-jaggery', icon: '🧂', sort_order: 1 },
  { category_slug: 'sugar-salt-dryfruits', name: 'Dry Fruits & Nuts', name_hi: 'ड्राई फ्रूट्स', slug: 'dryfruits-nuts', icon: '🥜', sort_order: 2 },

  // Personal Care & Bath
  { category_slug: 'personal-care', name: 'Bath & Oral Care', name_hi: 'साबुन और टूथपेस्ट', slug: 'bath-oral', icon: '🧼', sort_order: 1 },
  { category_slug: 'personal-care', name: 'Hair & Skin Care', name_hi: 'हेयर और स्किन केयर', slug: 'hair-skin', icon: '🧴', sort_order: 2 },

  // Cleaning & Laundry
  { category_slug: 'cleaning-laundry', name: 'Detergents & Dishwash', name_hi: 'डिटर्जेंट और बर्तन जेल', slug: 'detergents-wash', icon: '🫧', sort_order: 1 },
  { category_slug: 'cleaning-laundry', name: 'Floor & Toilet Cleaners', name_hi: 'फ्लोर और टॉयलेट क्लीनर', slug: 'cleaners-disinfectants', icon: '🧹', sort_order: 2 },

  // Pooja & Festive
  { category_slug: 'pooja-festive', name: 'Agarbatti & Kapoor', name_hi: 'अगरबत्ती और कपूर', slug: 'pooja-samagri', icon: '🪔', sort_order: 1 },
];

function suggestSubcategory(p) {
  if (p.subcategory_slug) return p.subcategory_slug;
  const cat = String(p.category_slug || '').toLowerCase();
  const hay = `${p.name || ''} ${p.brand || ''} ${p.unit || ''}`.toLowerCase();

  if (cat === 'snacks-biscuits') {
    if (/pepsi|coke|coca-cola|sprite|thums up|monster|hell energy|ocean|o'cean|misfits|aashirvaad|sunfeast marie|\bcombo\b|\bbottle\b/.test(hay)) {
      return 'snack-combos';
    }
    if (/biscuit|cookie|parle|good day|oreo|marie|rusk|cracker|bourbon|dark fantasy|britannia/.test(hay)) {
      return 'biscuits-cookies';
    }
    if (/maggi|noodle|yippee|pasta|macaroni/.test(hay)) {
      return 'noodles-pasta';
    }
    if (/kurkure|tedhe medhe|mad angles|no rulz|hashtags|nachos|puffcorn|puffs|bing?o xxx|popcorn/.test(hay)) {
      return 'kurkure-crunchies';
    }
    if (/namkeen|bhujia|sev|mixture|makhana|haldiram|aakash|murukku|kodubale|shankarapalli|pakoda/.test(hay)) {
      return 'namkeen-bhujia';
    }
    if (/chip|wafer|lay's|lays|balaji|uncle chipps|pringles|yellow diamond|too yumm|chheda|modern kitchens|bikaji.*chip|crax.*chip/.test(hay)) {
      return 'chips-wafers';
    }
    return 'namkeen-bhujia';
  }
  if (cat === 'atta-rice-dal') {
    if (/rice|basmati|poha|chawal/.test(hay)) return 'rice-poha';
    if (/dal|pulse|arhar|toor|moong|chana dal|urad|masoor|rajma/.test(hay)) return 'dal-pulses';
    return 'atta-flours';
  }
  if (cat === 'oil-ghee-masala') {
    if (/ghee/.test(hay)) return 'pure-ghee';
    if (/masala|mirch|haldi|jeera|dhaniya|spice|powder|turmeric|cumin/.test(hay)) return 'spices-masala';
    return 'cooking-oils';
  }
  if (cat === 'dairy-bread') {
    if (/bread|bun|pav|bakery/.test(hay)) return 'bread-bakery';
    if (/butter|paneer|cheese/.test(hay)) return 'butter-paneer';
    return 'milk-curd';
  }
  if (cat === 'tea-drinks') {
    if (/bournvita|horlicks|boost|complan|health/.test(hay)) return 'health-drinks';
    if (/cola|coke|pepsi|sprite|frooti|maaza|juice|soda|drink/.test(hay)) return 'cold-drinks-juices';
    return 'tea-coffee';
  }
  if (cat === 'sugar-salt-dryfruits') {
    if (/almond|badam|cashew|kaju|raisin|kishmish|pista|walnut|dates|khajoor|makhana/.test(hay)) return 'dryfruits-nuts';
    return 'sugar-salt-jaggery';
  }
  if (cat === 'personal-care') {
    if (/shampoo|oil|cream|lotion|face|hair/.test(hay)) return 'hair-skin';
    return 'bath-oral';
  }
  if (cat === 'cleaning-laundry') {
    if (/harpic|lizol|phenyl|toilet|floor|glass/.test(hay)) return 'cleaners-disinfectants';
    return 'detergents-wash';
  }
  if (cat === 'pooja-festive') return 'pooja-samagri';
  return '';
}

const DELIVERY_AREAS = [
  { name: 'Main Market & Jawahar Marg', eta: '15-20 mins', fee: 0, min_order: 99 },
  { name: 'Bus Stand & Gandhi Chowk', eta: '15-25 mins', fee: 0, min_order: 99 },
  { name: 'Old Jobat / Rajwada Mohalla', eta: '20-30 mins', fee: 10, min_order: 149 },
  { name: 'Krishi Upaj Mandi Area', eta: '20-30 mins', fee: 10, min_order: 149 },
  { name: 'Mission Compound / Hospital Road', eta: '25-35 mins', fee: 15, min_order: 149 },
  { name: 'Tehsil & Collectorate Colony', eta: '25-35 mins', fee: 15, min_order: 149 },
  { name: 'Bori Road / Udaigarh Road (Near Town)', eta: '35-45 mins', fee: 25, min_order: 249 },
];

const COUPONS = [
  { code: 'JOBAT50', type: 'flat', value: 50, min_order: 499, max_discount: 50, description: 'Flat ₹50 OFF on orders ₹499+' },
  { code: 'YUG10', type: 'percent', value: 10, min_order: 299, max_discount: 75, description: '10% OFF up to ₹75 on ₹299+' },
  { code: 'RASHAN100', type: 'flat', value: 100, min_order: 999, max_discount: 100, description: 'Flat ₹100 OFF on Monthly Rashan ₹999+' },
];

const STARTER_PRODUCTS = [
  // Atta, Rice & Dal
  { name: 'Aashirvaad Shudh Chakki Atta', name_hi: 'आशीर्वाद आटा', category_slug: 'atta-rice-dal', brand: 'Aashirvaad', unit: '5 kg', mrp: 285, price: 255, stock: 45, badge: 'Bestseller', is_featured: 1 },
  { name: 'Aashirvaad Shudh Chakki Atta', name_hi: 'आशीर्वाद आटा', category_slug: 'atta-rice-dal', brand: 'Aashirvaad', unit: '10 kg', mrp: 545, price: 489, stock: 30, badge: 'Value Pack', is_featured: 1 },
  { name: 'MP Sharbati Loose Gehu Atta', name_hi: 'एमपी शरबती आटा', category_slug: 'atta-rice-dal', brand: 'Yug Fresh', unit: '5 kg', mrp: 240, price: 210, stock: 60, badge: 'Fresh Milled', is_featured: 0 },
  { name: 'India Gate Basmati Rice Classic', name_hi: 'इंडिया गेट बासमती चावल', category_slug: 'atta-rice-dal', brand: 'India Gate', unit: '1 kg', mrp: 165, price: 142, stock: 40, badge: 'Top Rated', is_featured: 1 },
  { name: 'Daawat Rozana Super Basmati', name_hi: 'दावत रोजाना चावल', category_slug: 'atta-rice-dal', brand: 'Daawat', unit: '5 kg', mrp: 495, price: 425, stock: 25, badge: '14% OFF', is_featured: 0 },
  { name: 'Desi Toor Dal (Arhar Dal) Premium', name_hi: 'तूर दाल / अरहर दाल', category_slug: 'atta-rice-dal', brand: 'Yug Select', unit: '1 kg', mrp: 180, price: 158, stock: 70, badge: 'Fresh Crop', is_featured: 1 },
  { name: 'Moong Dal Dhuli (Yellow)', name_hi: 'मूंग धुली दाल', category_slug: 'atta-rice-dal', brand: 'Yug Select', unit: '1 kg', mrp: 145, price: 128, stock: 55, badge: '', is_featured: 0 },
  { name: 'Chana Dal Desi', name_hi: 'चना दाल', category_slug: 'atta-rice-dal', brand: 'Yug Select', unit: '1 kg', mrp: 110, price: 96, stock: 60, badge: '', is_featured: 0 },
  { name: 'Fortune Besan (100% Chana)', name_hi: 'फॉर्च्यून बेसन', category_slug: 'atta-rice-dal', brand: 'Fortune', unit: '500 g', mrp: 75, price: 65, stock: 50, badge: '', is_featured: 0 },
  { name: 'Rajdhani Poha (Indori Thick)', name_hi: 'इंदौरी पोहा', category_slug: 'atta-rice-dal', brand: 'Rajdhani', unit: '1 kg', mrp: 78, price: 64, stock: 80, badge: 'MP Special', is_featured: 1 },

  // Oil, Ghee & Masala
  { name: 'Fortune Sunlite Refined Sunflower Oil', name_hi: 'फॉर्च्यून सूरजमुखी तेल', category_slug: 'oil-ghee-masala', brand: 'Fortune', unit: '1 L', mrp: 175, price: 149, stock: 65, badge: 'Hot Deal', is_featured: 1 },
  { name: 'Fortune Soya Health Refined Oil', name_hi: 'फॉर्च्यून सोया तेल', category_slug: 'oil-ghee-masala', brand: 'Fortune', unit: '1 L', mrp: 160, price: 138, stock: 75, badge: '', is_featured: 0 },
  { name: 'Fortune Kachi Ghani Mustard Oil', name_hi: 'कच्ची घानी सरसों तेल', category_slug: 'oil-ghee-masala', brand: 'Fortune', unit: '1 L', mrp: 195, price: 169, stock: 45, badge: '', is_featured: 1 },
  { name: 'Amul Pure Cow Ghee', name_hi: 'अमूल शुद्ध घी', category_slug: 'oil-ghee-masala', brand: 'Amul', unit: '500 ml', mrp: 345, price: 319, stock: 30, badge: 'Pure', is_featured: 1 },
  { name: 'Patanjali Cow Ghee', name_hi: 'पतंजलि गाय का घी', category_slug: 'oil-ghee-masala', brand: 'Patanjali', unit: '1 L', mrp: 680, price: 625, stock: 20, badge: '', is_featured: 0 },
  { name: 'Everest Garam Masala', name_hi: 'एवरेस्ट गरम मसाला', category_slug: 'oil-ghee-masala', brand: 'Everest', unit: '100 g', mrp: 98, price: 88, stock: 60, badge: '', is_featured: 0 },
  { name: 'MDH Deggi Mirch Powder', name_hi: 'एमडीएच देगी मिर्च', category_slug: 'oil-ghee-masala', brand: 'MDH', unit: '100 g', mrp: 105, price: 94, stock: 45, badge: '', is_featured: 0 },
  { name: 'Everest Haldi (Turmeric) Powder', name_hi: 'हल्दी पाउडर', category_slug: 'oil-ghee-masala', brand: 'Everest', unit: '200 g', mrp: 75, price: 66, stock: 55, badge: '', is_featured: 0 },
  { name: 'Jeera (Cumin Seeds) Whole', name_hi: 'साबुत जीरा', category_slug: 'oil-ghee-masala', brand: 'Yug Select', unit: '250 g', mrp: 150, price: 129, stock: 40, badge: '', is_featured: 0 },

  // Dairy, Bread & Eggs
  { name: 'Amul Taaza Toned Milk', name_hi: 'अमूल ताज़ा दूध', category_slug: 'dairy-bread', brand: 'Amul', unit: '500 ml', mrp: 28, price: 27, stock: 80, badge: 'Daily Fresh', is_featured: 1 },
  { name: 'Amul Gold Full Cream Milk', name_hi: 'अमूल गोल्ड दूध', category_slug: 'dairy-bread', brand: 'Amul', unit: '1 L', mrp: 68, price: 66, stock: 50, badge: '', is_featured: 0 },
  { name: 'Amul Pasteurised Butter', name_hi: 'अमूल बटर', category_slug: 'dairy-bread', brand: 'Amul', unit: '100 g', mrp: 60, price: 57, stock: 40, badge: '', is_featured: 1 },
  { name: 'Amul Fresh Paneer Block', name_hi: 'अमूल पनीर', category_slug: 'dairy-bread', brand: 'Amul', unit: '200 g', mrp: 95, price: 89, stock: 25, badge: 'Fresh', is_featured: 0 },
  { name: 'Fresh White Sandwich Bread', name_hi: 'ताज़ा ब्रेड', category_slug: 'dairy-bread', brand: 'Harvest', unit: '400 g', mrp: 45, price: 42, stock: 35, badge: '', is_featured: 0 },

  // Snacks & Biscuits
  { name: 'Parle-G Gold Biscuits Family Pack', name_hi: 'पारले-जी बिस्कुट', category_slug: 'snacks-biscuits', brand: 'Parle', unit: '1 kg', mrp: 130, price: 115, stock: 60, badge: 'Family Saver', is_featured: 1 },
  { name: 'Britannia Good Day Cashew', name_hi: 'गुड डे काजू बिस्कुट', category_slug: 'snacks-biscuits', brand: 'Britannia', unit: '200 g', mrp: 45, price: 40, stock: 70, badge: '', is_featured: 0 },
  { name: 'Haldiram Aloo Bhujia', name_hi: 'हल्दीराम आलू भुजिया', category_slug: 'snacks-biscuits', brand: 'Haldiram', unit: '400 g', mrp: 110, price: 98, stock: 45, badge: 'Bestseller', is_featured: 1 },
  { name: 'Ratlami Sev Namkeen Special', name_hi: 'रतलामी सेव नमकीन', category_slug: 'snacks-biscuits', brand: 'Yug Special', unit: '500 g', mrp: 140, price: 119, stock: 40, badge: 'Malwa Taste', is_featured: 1 },
  { name: 'Maggi 2-Minute Masala Noodles (4 Pack)', name_hi: 'मैगी नूडल्स', category_slug: 'snacks-biscuits', brand: 'Nestle', unit: '280 g', mrp: 60, price: 56, stock: 90, badge: '', is_featured: 1 },

  // Tea, Coffee & Drinks
  { name: 'Tata Tea Gold', name_hi: 'टाटा टी गोल्ड चाय', category_slug: 'tea-drinks', brand: 'Tata', unit: '500 g', mrp: 310, price: 279, stock: 40, badge: 'Bestseller', is_featured: 1 },
  { name: 'Brooke Bond Red Label Tea', name_hi: 'रेड लेबल चाय', category_slug: 'tea-drinks', brand: 'Red Label', unit: '500 g', mrp: 275, price: 249, stock: 45, badge: '', is_featured: 0 },
  { name: 'Nescafe Classic Instant Coffee', name_hi: 'नेस्कैफे कॉफी', category_slug: 'tea-drinks', brand: 'Nescafe', unit: '45 g', mrp: 185, price: 169, stock: 30, badge: '', is_featured: 0 },
  { name: 'Bournvita Health Drink', name_hi: 'बॉर्नविटा', category_slug: 'tea-drinks', brand: 'Cadbury', unit: '500 g', mrp: 265, price: 239, stock: 25, badge: '', is_featured: 0 },
  { name: 'Coca-Cola Soft Drink Bottle', name_hi: 'कोका कोला', category_slug: 'tea-drinks', brand: 'Coca-Cola', unit: '2.25 L', mrp: 99, price: 89, stock: 40, badge: 'Chilled', is_featured: 0 },

  // Sugar, Salt & Dry Fruits
  { name: 'Fine Crystal Sugar (Cheeni)', name_hi: 'दानेदार चीनी / शक्कर', category_slug: 'sugar-salt-dryfruits', brand: 'Yug Select', unit: '1 kg', mrp: 52, price: 46, stock: 120, badge: 'Daily Need', is_featured: 1 },
  { name: 'Desi Gud (Organic Jaggery)', name_hi: 'देसी गुड़', category_slug: 'sugar-salt-dryfruits', brand: 'Yug Select', unit: '1 kg', mrp: 75, price: 62, stock: 50, badge: '', is_featured: 0 },
  { name: 'Tata Salt Iodized Vacuum', name_hi: 'टाटा नमक', category_slug: 'sugar-salt-dryfruits', brand: 'Tata', unit: '1 kg', mrp: 28, price: 26, stock: 150, badge: '', is_featured: 1 },
  { name: 'California Almonds (Badam)', name_hi: 'कैलिफोर्निया बादाम', category_slug: 'sugar-salt-dryfruits', brand: 'Yug Dryfruits', unit: '250 g', mrp: 260, price: 215, stock: 35, badge: '17% OFF', is_featured: 1 },
  { name: 'Whole Cashews W320 (Kaju)', name_hi: 'काजू', category_slug: 'sugar-salt-dryfruits', brand: 'Yug Dryfruits', unit: '250 g', mrp: 295, price: 249, stock: 30, badge: '', is_featured: 0 },

  // Personal Care & Bath
  { name: 'Dettol Original Bathing Soap (Pack of 4)', name_hi: 'डेटॉल साबुन 4 पैक', category_slug: 'personal-care', brand: 'Dettol', unit: '4 x 125 g', mrp: 210, price: 185, stock: 45, badge: 'Value Pack', is_featured: 1 },
  { name: 'Colgate Strong Teeth Toothpaste', name_hi: 'कोलगेट टूथपेस्ट', category_slug: 'personal-care', brand: 'Colgate', unit: '200 g', mrp: 135, price: 118, stock: 55, badge: '', is_featured: 0 },
  { name: 'Parachute 100% Pure Coconut Oil', name_hi: 'पैराशूट नारियल तेल', category_slug: 'personal-care', brand: 'Parachute', unit: '300 ml', mrp: 155, price: 139, stock: 40, badge: '', is_featured: 0 },
  { name: 'Clinic Plus Strong & Long Shampoo', name_hi: 'क्लिनिक प्लस शैम्पू', category_slug: 'personal-care', brand: 'Clinic Plus', unit: '340 ml', mrp: 235, price: 199, stock: 30, badge: '', is_featured: 0 },

  // Cleaning & Laundry
  { name: 'Surf Excel Easy Wash Detergent', name_hi: 'सर्फ एक्सेल पाउडर', category_slug: 'cleaning-laundry', brand: 'Surf Excel', unit: '1 kg', mrp: 155, price: 135, stock: 50, badge: 'Popular', is_featured: 1 },
  { name: 'Vim Dishwash Gel Lemon', name_hi: 'विम लिक्विड जेल', category_slug: 'cleaning-laundry', brand: 'Vim', unit: '500 ml', mrp: 115, price: 99, stock: 45, badge: '', is_featured: 0 },
  { name: 'Harpic Power Plus Toilet Cleaner', name_hi: 'हार्पिक क्लीनर', category_slug: 'cleaning-laundry', brand: 'Harpic', unit: '1 L', mrp: 215, price: 189, stock: 35, badge: '', is_featured: 0 },
  { name: 'Lizol Floor Cleaner Citrus', name_hi: 'लाइजॉल फ्लोर क्लीनर', category_slug: 'cleaning-laundry', brand: 'Lizol', unit: '1 L', mrp: 225, price: 195, stock: 30, badge: '', is_featured: 0 },

  // Pooja & Combos
  { name: 'Mangaldeep Sandalwood Agarbatti', name_hi: 'मंगलदीप अगरबत्ती', category_slug: 'pooja-festive', brand: 'Mangaldeep', unit: '100 sticks', mrp: 60, price: 50, stock: 70, badge: '', is_featured: 0 },
  { name: 'Pure Bhimseni Camphor (Kapoor)', name_hi: 'शुद्ध कपूर', category_slug: 'pooja-festive', brand: 'Yug Pooja', unit: '100 g', mrp: 140, price: 119, stock: 40, badge: '', is_featured: 0 },
  { name: 'Jobat Monthly Family Rashan Combo (10 Items)', name_hi: 'मंथली फैमिली राशन कॉम्बो', category_slug: 'combos', brand: 'Yug Provision', unit: '1 Combo', mrp: 1499, price: 1249, stock: 20, image_url: 'https://res.cloudinary.com/dlrmxox6q/image/upload/f_auto,q_auto,w_500/v1797407139/yug-provision/site/site_rashan-combo.jpg', badge: 'Save ₹250', is_featured: 1, description: 'Includes 5kg Atta, 2kg Basmati Rice, 1kg Toor Dal, 1L Fortune Oil, 1kg Sugar, 1kg Tata Salt, 250g Tea, 500g Poha, 100g Haldi & Mirch.' },
];

function buildAutoVariants(p) {
  const u = String(p.unit || '').trim().toLowerCase();
  const mrp = Number(p.mrp) || Number(p.price);
  const price = Number(p.price);
  const scale = (mult) => ({
    mrp: Math.max(1, Math.round(mrp * mult)),
    price: Math.max(1, Math.round(price * mult)),
  });

  if (u === '5 kg') {
    const v1 = scale(0.2);
    const v10 = scale(2);
    return [
      { label: '1 kg', ...v1 },
      { label: '5 kg', mrp, price },
      { label: '10 kg', ...v10 },
    ];
  }
  if (u === '10 kg') {
    const v5 = scale(0.5);
    const v25 = scale(2.5);
    return [
      { label: '5 kg', ...v5 },
      { label: '10 kg', mrp, price },
      { label: '25 kg', ...v25 },
    ];
  }
  if (u === '1 kg') {
    const v500 = scale(0.5);
    const v2 = scale(2);
    const v5 = scale(5);
    return [
      { label: '500 g', ...v500 },
      { label: '1 kg', mrp, price },
      { label: '2 kg', ...v2 },
      { label: '5 kg', ...v5 },
    ];
  }
  if (u === '500 g') {
    const v250 = scale(0.5);
    const v1k = scale(2);
    return [
      { label: '250 g', ...v250 },
      { label: '500 g', mrp, price },
      { label: '1 kg', ...v1k },
    ];
  }
  if (u === '250 g') {
    const v100 = scale(0.4);
    const v500 = scale(2);
    return [
      { label: '100 g', ...v100 },
      { label: '250 g', mrp, price },
      { label: '500 g', ...v500 },
    ];
  }
  if (u === '100 g' || u === '200 g') {
    const mult = u === '100 g' ? 2 : 2.5;
    return [
      { label: p.unit, mrp, price },
      { label: u === '100 g' ? '200 g' : '500 g', ...scale(mult) },
      { label: u === '100 g' ? '500 g' : '1 kg', ...scale(5) },
    ];
  }
  if (u === '1 l') {
    return [
      { label: '500 ml', ...scale(0.5) },
      { label: '1 L', mrp, price },
      { label: '2 L', ...scale(2) },
      { label: '5 L Tin', ...scale(5) },
    ];
  }
  if (u === '500 ml') {
    return [
      { label: '250 ml', ...scale(0.5) },
      { label: '500 ml', mrp, price },
      { label: '1 L', ...scale(2) },
    ];
  }
  return [
    { label: p.unit || '1 Pack', mrp, price },
    { label: `2 × ${p.unit}`, ...scale(2) },
    { label: `4 × ${p.unit}`, ...scale(4) },
  ];
}

function buildSeoDescription(p) {
  if (p.description) return p.description;
  const hi = p.name_hi ? ` (${p.name_hi})` : '';
  return `Buy authentic ${p.name}${hi} online in Jobat at wholesale kirana price from Yug Provision. Fresh stock by ${p.brand || 'Yug Select'} available in multiple weight packs with 15-20 min doorstep delivery across Jobat, Alirajpur (MP).`;
}

async function seedDatabase(forceProducts = false) {
  let inserted = 0;

  await withTransaction(async (tx) => {
    // Settings
    for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
      await tx.run('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)', k, v);
    }

    // Categories
    for (const c of CATEGORIES) {
      await tx.run(
        `INSERT OR IGNORE INTO categories (name, name_hi, slug, icon, color, sort_order)
         VALUES (?, ?, ?, ?, ?, ?)`,
        c.name,
        c.name_hi,
        c.slug,
        c.icon,
        c.color,
        c.sort_order
      );
    }

    // Subcategories
    for (const sc of SUBCATEGORIES) {
      await tx.run(
        `INSERT OR IGNORE INTO subcategories (category_slug, name, name_hi, slug, icon, sort_order)
         VALUES (?, ?, ?, ?, ?, ?)`,
        sc.category_slug,
        sc.name,
        sc.name_hi,
        sc.slug,
        sc.icon,
        sc.sort_order
      );
    }

    // Delivery areas
    for (const a of DELIVERY_AREAS) {
      await tx.run(
        `INSERT OR IGNORE INTO delivery_areas (name, eta, fee, min_order, is_active)
         VALUES (?, ?, ?, ?, 1)`,
        a.name,
        a.eta,
        a.fee,
        a.min_order
      );
    }

    // Coupons
    for (const cp of COUPONS) {
      await tx.run(
        `INSERT OR IGNORE INTO coupons (code, type, value, min_order, max_discount, description, is_active)
         VALUES (?, ?, ?, ?, ?, ?, 1)`,
        cp.code,
        cp.type,
        cp.value,
        cp.min_order,
        cp.max_discount,
        cp.description
      );
    }

    // Products
    const countRow = await tx.get('SELECT COUNT(*) as cnt FROM products');
    if (Number(countRow?.cnt || 0) === 0 || forceProducts) {
      for (const p of STARTER_PRODUCTS) {
        if (forceProducts) {
          const dup = await tx.get('SELECT id FROM products WHERE name = ? AND unit = ?', p.name, p.unit);
          if (dup) continue;
        }
        await tx.run(
          `INSERT INTO products (name, name_hi, category_slug, subcategory_slug, brand, unit, mrp, price, stock, image_url, badge, is_featured, is_active, description, variants_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
          p.name,
          p.name_hi || '',
          p.category_slug,
          suggestSubcategory(p),
          p.brand || '',
          p.unit,
          p.mrp,
          p.price,
          p.stock,
          p.image_url || '',
          p.badge || '',
          p.is_featured || 0,
          buildSeoDescription(p),
          JSON.stringify(buildAutoVariants(p))
        );
        inserted++;
      }
    }

    // Seed welcome promo notifications on a fresh database
    const notifCount = await tx.get('SELECT COUNT(*) as cnt FROM notifications');
    if (Number(notifCount?.cnt || 0) === 0) {
      await tx.run(
        `INSERT INTO notifications (user_id, title, message, type, image_url, cta_label, cta_action)
         VALUES (NULL, ?, ?, ?, ?, ?, ?)`,
        '🔥 Jobat Maha Bachat Sale — Up to 20% OFF!',
        'Use code JOBAT50 on orders ₹499+ & enjoy 15-20 min express delivery across Jobat.',
        'offer',
        'https://res.cloudinary.com/dlrmxox6q/image/upload/f_auto,q_auto,w_900/v1797407137/yug-provision/site/site_hero-tote.jpg',
        'Shop Offers',
        'shop'
      );
      await tx.run(
        `INSERT INTO notifications (user_id, title, message, type, image_url, cta_label, cta_action)
         VALUES (NULL, ?, ?, ?, ?, ?, ?)`,
        '📦 Monthly Family Rashan Combos Ready!',
        'Order multi-weight Atta, Dal, Oil & Daily Needs in 1 tap or send your Kirana Parchhi.',
        'event',
        'https://res.cloudinary.com/dlrmxox6q/image/upload/f_auto,q_auto,w_500/v1797407139/yug-provision/site/site_rashan-combo.jpg',
        'Browse Categories',
        'categories'
      );
    }
  });

  // Backfill or repair stale variants (e.g., old auto-discounted Saver packs or edited prices) & SEO descriptions
  const allProds = await dbAll('SELECT * FROM products');
  const toRepair = [];
  for (const ep of allProds) {
    let needsVariantSync = !ep.variants_json || ep.variants_json === '[]';
    if (!needsVariantSync) {
      try {
        const parsed = JSON.parse(ep.variants_json);
        const unitMatch = Array.isArray(parsed)
          ? parsed.find((v) => String(v.label || '').toLowerCase() === String(ep.unit || '').toLowerCase())
          : null;
        const hasOldAutoDiscount = Array.isArray(parsed) && parsed.some((v) => String(v.label || '').includes('(Saver)'));
        if (hasOldAutoDiscount || (unitMatch && (Number(unitMatch.price) !== Number(ep.price) || Number(unitMatch.mrp) !== Number(ep.mrp)))) {
          needsVariantSync = true;
        }
      } catch (_) {
        needsVariantSync = true;
      }
    }
    const needsDesc = !ep.description;
    const needsSubcat = !ep.subcategory_slug;
    const inferredSubcat = needsSubcat ? suggestSubcategory(ep) : ep.subcategory_slug;
    if (needsVariantSync || needsDesc || (needsSubcat && inferredSubcat)) {
      toRepair.push({
        id: ep.id,
        vars: needsVariantSync ? JSON.stringify(buildAutoVariants(ep)) : ep.variants_json,
        desc: ep.description || buildSeoDescription(ep),
        subcat: inferredSubcat || '',
      });
    }
  }
  if (toRepair.length > 0) {
    await withTransaction(async (tx) => {
      for (const r of toRepair) {
        await tx.run('UPDATE products SET variants_json = ?, description = ?, subcategory_slug = ? WHERE id = ?', r.vars, r.desc, r.subcat, r.id);
      }
    });
  }
  return inserted;
}

module.exports = {
  seedDatabase,
  STARTER_PRODUCTS,
  CATEGORIES,
  SUBCATEGORIES,
  suggestSubcategory,
  buildAutoVariants,
  buildSeoDescription,
};
