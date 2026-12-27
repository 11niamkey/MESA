import { Chef, Dish } from '../types';
import { Language } from './i18n';

interface DishTranslationEn {
  name?: string;
  description?: string;
  ingredients?: string[];
  preparation?: string;
}

interface ChefTranslationEn {
  bio?: string;
  fullBio?: string;
  specialties?: string[];
}

export const COUNTRY_NAME_EN: Record<string, string> = {
  Italia: 'Italy',
  Francia: 'France',
  Spagna: 'Spain',
  Grecia: 'Greece',
  Germania: 'Germany',
  Portogallo: 'Portugal',
  Svezia: 'Sweden',
  'Regno Unito': 'United Kingdom',
  "Costa d'Avorio": 'Ivory Coast',
  Nigeria: 'Nigeria',
  Senegal: 'Senegal',
  Marocco: 'Morocco',
  Etiopia: 'Ethiopia',
  Egitto: 'Egypt',
  Ghana: 'Ghana',
  Kenya: 'Kenya',
  Camerun: 'Cameroon',
  Tunisia: 'Tunisia',
  Sudafrica: 'South Africa',
  'R.D. Congo': 'DR Congo',
  Mali: 'Mali',
  Somalia: 'Somalia',
  Madagascar: 'Madagascar',
  Giappone: 'Japan',
  Cina: 'China',
  India: 'India',
  Thailandia: 'Thailand',
  'Corea del Sud': 'South Korea',
  Vietnam: 'Vietnam',
  Libano: 'Lebanon',
  Turchia: 'Turkey',
  Messico: 'Mexico',
  Argentina: 'Argentina',
  Brasile: 'Brazil',
  Perù: 'Peru',
  'Stati Uniti': 'United States',
};

export const translateCountryName = (countryName?: string, lang: Language = 'it'): string => {
  if (!countryName) return '';
  if (lang !== 'en') return countryName;
  return COUNTRY_NAME_EN[countryName] || countryName;
};

export const CHEF_TRANSLATIONS_EN: Record<string, ChefTranslationEn> = {
  c1: {
    bio: 'Authentic Roman home cooking and fresh handmade pasta.',
    fullBio: 'Maria has been cooking since age 6, learning classic Roman family recipes from her grandmother and crafting handmade pasta daily.',
    specialties: ['Lasagna', 'Carbonara', 'Handmade Pasta'],
  },
  c9: {
    bio: 'Classic Parisian home cooking and slow-braised dishes.',
    fullBio: 'Jean-Luc spent years in neighborhood Parisian bistros before bringing the warmth and elegance of French home cooking to local tables.',
    specialties: ['Coq au Vin', 'French Classics'],
  },
  c11: {
    bio: 'Cretan mezedes and traditional homemade moussaka.',
    fullBio: 'Originally from Crete, Nikos cooks Greek island recipes using family cold-pressed olive oil and fresh Mediterranean herbs.',
    specialties: ['Moussaka', 'Mezedes'],
  },
  c27: {
    bio: 'Artisanal sausages and naturally fermented sauerkraut.',
    fullBio: 'Hans is a master of traditional Bavarian fermentation, preparing homemade sauerkraut aged naturally for at least four weeks.',
    specialties: ['Bratwurst', 'Sauerkraut'],
  },
  c28: {
    bio: 'Traditional Portuguese codfish recipes cooked with love.',
    fullBio: 'In Portugal they say there is a bacalhau recipe for every day of the year. Maria prepares her family favorites from scratch.',
    specialties: ['Bacalhau à Brás', 'Portuguese Cuisine'],
  },
  c31: {
    bio: 'Classic Swedish meatballs and Nordic comfort flavors.',
    fullBio: 'Sven brings cozy Scandinavian flavors to the table with tender homemade meatballs, creamy mash, gravy, and lingonberry jam.',
    specialties: ['Swedish Meatballs', 'Nordic Comfort Food'],
  },
  c32: {
    bio: 'Authentic Sicilian street food and golden arancine.',
    fullBio: 'Born near the vibrant markets of Palermo, Calogero brings crispy saffron arancine and traditional Sicilian flavors.',
    specialties: ['Arancine', 'Cannoli'],
  },
  c51: {
    bio: 'Traditional Friulian home cooking and alpine Carnia recipes.',
    fullBio: 'Raised in the hills of Western Friuli, Elena makes crispy Montasio DOP frico, handmade cjarsons, and classic Friulian tiramisu.',
    specialties: ['Friulian Frico', 'Cjarsons', 'Tiramisu'],
  },
  c52: {
    bio: 'True Neapolitan tradition: slow sauces, oven bakes, and natural doughs.',
    fullBio: 'Born in Naples, Ciro brings Sunday Neapolitan aromas to the table with San Marzano tomatoes, fresh basil, and 24-hour fermented dough.',
    specialties: ['Eggplant Parmigiana', 'Gnocchi alla Sorrentina', 'Homemade Margherita'],
  },
  c53: {
    bio: 'Rustic Tuscan flavors: peasant soups, slow ragù, and almond biscuits.',
    fullBio: 'Passionate about authentic Sienese countryside cooking, Lorenzo prepares hearty vegetable soups, handmade pappardelle, and crisp cantucci.',
    specialties: ['Tuscan Ribollita', 'Wild Boar Pappardelle', 'Almond Cantucci'],
  },
  c54: {
    bio: 'Emilian pasta maker: hand-rolled egg pasta and Bolognese classics.',
    fullBio: 'Trained in her family kitchen between Modena and Bologna, Giulia rolls fresh egg dough daily for tortellini, tagliatelle, and airy gnocco fritto.',
    specialties: ['Tortellini in Broth', 'Tagliatelle al Ragù', 'Gnocco Fritto'],
  },
  c55: {
    bio: 'Italian coastal seafood and Ligurian pesto made fresh daily.',
    fullBio: 'Raised between the Ligurian Riviera and the Adriatic coast, Matteo cooks balanced seafood dishes and bright Genovese basil pesto to order.',
    specialties: ['Trofie al Pesto', 'Seafood Risotto', 'Crispy Fritto Misto'],
  },
  c33: {
    bio: 'Traditional British pies and comforting Sunday roasts.',
    fullBio: "Emma cooks classic British Sunday dishes, with rich Shepherd's pie and slow-roasted favorites made from scratch.",
  },
  c34: {
    bio: 'Authentic Valencian seafood paella cooked in wide pans.',
    fullBio: 'Jordi brings coastal Spanish traditions with aromatic saffron bomba rice and fresh seafood.',
  },
  c3: {
    bio: 'Smoky Nigerian Party Jollof, spicy Suya skewers, and Egusi soup.',
    fullBio: 'Adunni prepares bold West African classics cooked slowly with aromatic peppers, ground spices, and fresh ingredients.',
  },
  c4: {
    bio: 'Senegalese Thieboudienne, citrus Yassa chicken, and crispy fish pastels.',
    fullBio: 'Moussa celebrates Senegalese hospitality (Teranga) with slow-simmered fish, caramelized onions, and bright lime marinades.',
  },
  c8: {
    bio: 'Slow-cooked Moroccan tagines with warm spices and sweet prunes.',
    fullBio: 'Fatima cooks in traditional clay tagines so every meat and vegetable dish stays tender and deeply aromatic.',
  },
  c13: {
    bio: 'Spicy Ethiopian Zighinì served on homemade Injera.',
    fullBio: 'Amara prepares authentic Ethiopian stews simmered with berbere spices and served on soft fermented injera.',
  },
  c5: {
    bio: 'Authentic Ivorian Attiéké, fried plantains, and coastal fish.',
    fullBio: 'Koffi brings the vibrant flavors of Ivory Coast with fluffy fermented cassava attiéké, crispy fish, and slow-cooked kédjénou.',
  },
  c6: {
    bio: 'Traditional Cairo family recipes and sweet semolina desserts.',
    fullBio: 'Nadia cooks classic Egyptian comfort food from hearty koshary to crispy fava bean ta’ameya and honey basbousa.',
  },
  c7: {
    bio: 'Authentic Ghanaian Waakye, Red Red stew, and spiced plantains.',
    fullBio: 'Kwame shares warm West African recipes from Accra, rich in slow-simmered beans, spices, and sweet fried plantains.',
  },
  c21: {
    bio: 'Swahili coastal cuisine from Mombasa with fragrant spices.',
    fullBio: 'Zalika blends East African and Indian Ocean spices for aromatic pilau, grilled nyama choma, and crispy samosas.',
  },
  c23: {
    bio: 'Authentic Cameroonian Ndolé, Poulet DG, and golden beignets.',
    fullBio: 'Samuel prepares rich Cameroonian classics with bitterleaf, ground peanuts, fresh prawns, and sweet plantains.',
  },
  c26: {
    bio: 'Spicy Tunisian fish couscous, crispy Brik, and Harissa Ojja.',
    fullBio: 'Leila crafts hand-rolled couscous and crisp golden brik pastries inspired by coastal Tunisian home cooking.',
  },
  c2: {
    bio: 'Osaka sushi master crafting fresh nigiri and sashimi.',
    fullBio: 'Kenji brings Japanese precision and fresh seasonal fish to every hand-pressed nigiri and sashimi platter.',
  },
  c15: {
    bio: 'Vibrant Bangkok street food and wok-fired Pad Thai.',
    fullBio: 'Siriwat balances sweet, sour, salty, and spicy notes in authentic Thai noodle and wok classics.',
  },
  c16: {
    bio: 'Korean Bibimbap, handmade kimchi, and traditional ferments.',
    fullBio: 'Ji-Soo prepares colorful Korean bowls with crisp seasoned vegetables, marinated beef, and house gochujang.',
  },
  c17: {
    bio: 'Authentic Punjabi curries and creamy tandoori classics.',
    fullBio: 'Priya slow-simmers aromatic North Indian spices for rich butter chicken and comforting homemade curries.',
  },
  c18: {
    bio: 'Lebanese Mezzé, velvety hummus, and crisp homemade falafel.',
    fullBio: 'Samir celebrates Levantine sharing tables with smoky babaganoush, fresh pita bread, and herb-packed falafel.',
  },
  c19: {
    bio: 'Aromatic Vietnamese Pho broth and fresh spring rolls.',
    fullBio: 'Minh simmers traditional beef bone broth for hours with star anise, cinnamon, and fresh ginger.',
  },
  c20: {
    bio: 'Crispy pistachio Baklava and gourmet Turkish specialties.',
    fullBio: 'Osman layers paper-thin phyllo pastry with roasted pistachios and floral honey alongside savory Anatolian dishes.',
  },
  c35: {
    bio: 'Handmade steamed pork dumplings and classic Chinese flavors.',
    fullBio: 'Wei folds delicate dumplings by hand every day, served hot with black vinegar and soy dipping sauce.',
  },
  c10: {
    bio: 'Authentic Mexican street Tacos al Pastor with fresh pineapple.',
    fullBio: 'Elena brings vibrant Mexican street food with achiote-marinated pork, warm corn tortillas, and fresh cilantro.',
  },
  c29: {
    bio: 'Hand-crimped Argentine empanadas and traditional grill flavors.',
    fullBio: 'Sofia bakes golden empanadas filled with spiced beef, sweet corn humita, and melted cheese.',
  },
  c12: {
    bio: 'Traditional Brazilian Feijoada and warm Carioca hospitality.',
    fullBio: 'Beatriz slow-cooks rich black bean feijoada served with fluffy rice, toasted farofa, and fresh orange slices.',
  },
  c14: {
    bio: 'Fresh Peruvian Ceviche and coastal Nikkei specialties.',
    fullBio: 'Carlos marinates fresh white fish in bright lime leche de tigre with red onion, chili, and cilantro.',
  },
  c30: {
    bio: '12-hour slow-smoked BBQ pulled pork and classic American comfort.',
    fullBio: 'John slow-smokes pork shoulder for 12 hours until tender, served with tangy BBQ sauce and crisp coleslaw.',
  },
  c22: {
    bio: 'South African Bobotie, spicy Chakalaka, and grilled Boerewors.',
    fullBio: 'Jabari brings Rainbow Nation comfort dishes with warm Cape Malay spices and smoky flame-grilled sausages.',
  },
  c24: {
    bio: 'Congolese Moambe chicken, banana-leaf fish, and warm mikate.',
    fullBio: 'Bantu cooks rich Central African home recipes wrapped in fragrant banana leaves and palm-nut sauces.',
  },
  c25: {
    bio: 'Creamy Malian peanut Maafe and citrus-marinated Yassa fish.',
    fullBio: 'Anika prepares comforting Sahel classics with roasted peanut stews, caramelized onions, and steamed breads.',
  },
  c40: {
    bio: 'Fragrant Somali Bariis Iskukaris rice and crispy Sambusas.',
    fullBio: 'Faduma seasons basmati rice with traditional Xawaash spice blend alongside tender braised lamb and hand-folded sambusas.',
  },
  c41: {
    bio: 'Madagascan Romazava beef stew and Bourbon vanilla coconut chicken.',
    fullBio: 'Tendry combines fresh ginger, aromatic greens, and Madagascar Bourbon vanilla in authentic island home cooking.',
  },
};

export const DISH_TRANSLATIONS_EN: Record<string, DishTranslationEn> = {
  d1_1: {
    name: 'Lasagna alla Bolognese',
    description: 'Five layers of fresh handmade egg pasta, velvety béchamel, and traditional 6-hour slow-cooked ragù.',
    ingredients: ['Fresh egg pasta sheets', 'Beef and pork ragù', 'Béchamel sauce', 'Parmigiano Reggiano', 'Nutmeg'],
    preparation: 'The ragù simmers slowly for 6 hours following a family recipe, then layers are assembled by hand and baked until golden.',
  },
  d1_2: {
    name: 'Trastevere Carbonara',
    description: 'Authentic Roman rigatoni with crispy guanciale, Pecorino Romano DOP, and silky fresh egg yolk cream.',
    ingredients: ['Rigatoni', 'Guanciale', 'Pecorino Romano DOP', 'Organic egg yolks', 'Freshly cracked black pepper'],
    preparation: 'Guanciale is slowly rendered until crisp; pasta is tossed off the heat with egg yolk and Pecorino cream.',
  },
  d9_1: {
    name: 'Coq au Vin',
    description: 'Free-range chicken slowly braised in full-bodied red wine with mushrooms, smoked bacon, and pearl onions.',
  },
  d11_1: {
    name: 'Traditional Moussaka',
    description: 'Baked layers of golden eggplant, potatoes, spiced minced beef, and creamy gratinated béchamel.',
  },
  d27_1: {
    name: 'Bratwurst & Sauerkraut',
    description: 'Pair of grilled artisanal sausages served with homemade fermented sauerkraut and sweet Bavarian mustard.',
  },
  d28_1: {
    name: 'Bacalhau à Brás',
    description: 'Shredded salted cod tossed with crispy matchstick potatoes, onions, soft eggs, black olives, and fresh parsley.',
  },
  d31_1: {
    name: 'Swedish Meatballs',
    description: 'Savory homemade meatballs served with creamy mashed potatoes, rich gravy, and lingonberry jam.',
  },
  d32_1: {
    name: 'Sicilian Arancina al Ragù',
    description: 'Golden fried saffron rice ball stuffed with rich Sicilian meat ragù, sweet peas, and melted caciocavallo cheese.',
  },
  d33_1: {
    name: "Shepherd's Pie",
    description: 'Slow-simmered minced lamb with garden vegetables topped with a golden, buttery mashed potato crust.',
  },
  d34_1: {
    name: 'Seafood Paella (Paella de Marisco)',
    description: 'Saffron bomba rice cooked in a traditional wide pan with calamari, prawns, and fresh mussels.',
  },
  d51_1: {
    name: 'Friulian Frico with Polenta',
    description: 'Crispy, golden pan-fried cake of aged Montasio DOP cheese and potatoes, served hot with creamy corn polenta.',
    ingredients: ['Montasio DOP cheese (young & aged)', 'Yellow potatoes', 'Golden onion', 'Cornmeal polenta', 'Sea salt'],
    preparation: 'Thinly sliced potatoes sauté gently with onion, then Montasio cheese is melted in until a crisp golden crust forms on both sides.',
  },
  d51_2: {
    name: 'Carnian Cjarsons',
    description: 'Handmade Friulian alpine ravioli stuffed with potatoes, smoked ricotta, and mountain herbs, finished with melted butter.',
    ingredients: ['Boiled potatoes', 'Wheat flour', 'Smoked Friulian ricotta', 'Mountain herbs', 'Alpine butter', 'Hint of cinnamon'],
    preparation: 'Soft dough folded into half-moons by hand, boiled fresh, and topped with browned butter and grated smoked ricotta.',
  },
  d51_3: {
    name: 'Classic Friulian Tiramisu',
    description: 'The iconic regional dessert: espresso-soaked ladyfingers layered with airy mascarpone cream and bitter cocoa.',
    ingredients: ['Fresh mascarpone', 'Pasteurized fresh eggs', 'Artisanal savoiardi', 'Moka espresso', 'Sugar', 'Unsweetened cocoa'],
    preparation: 'Mascarpone cream is whipped until light and layered with espresso-dipped ladyfingers, then chilled for at least 6 hours.',
  },
  d52_1: {
    name: 'Eggplant Parmigiana',
    description: 'Generous baked layers of golden eggplant, San Marzano tomato sauce, melted fior di latte mozzarella, Parmigiano, and fresh basil.',
    ingredients: ['Purple eggplants', 'San Marzano DOP tomatoes', 'Fior di latte mozzarella', 'Parmigiano Reggiano', 'Fresh basil', 'Extra virgin olive oil'],
    preparation: 'Eggplants are salted, browned, layered with fragrant basil tomato sauce and mozzarella, and oven-baked until bubbling.',
  },
  d52_2: {
    name: 'Gnocchi alla Sorrentina',
    description: 'Homemade potato gnocchi baked in a clay dish with sweet tomato sauce, stretchy mozzarella, and fresh basil.',
    ingredients: ['Floury potatoes', 'Type 00 flour', 'Tomato passata', 'Fior di latte mozzarella', 'Parmigiano Reggiano', 'Fresh basil'],
    preparation: 'Hand-rolled gnocchi are tossed with fresh tomato sauce and diced mozzarella, then baked for 10 minutes until melted.',
  },
  d52_3: {
    name: 'Homemade Pizza Margherita',
    description: '24-hour naturally fermented dough topped with hand-crushed San Marzano tomatoes, fior di latte, basil, and olive oil.',
    ingredients: ['Type 0 wheat flour', 'Sourdough starter', 'San Marzano peeled tomatoes', 'Fior di latte', 'Fresh basil', 'Extra virgin olive oil'],
    preparation: 'High-hydration dough matures for 24 hours, is stretched by hand, and baked at high heat on a baking stone.',
  },
  d53_1: {
    name: 'Tuscan Ribollita Soup',
    description: 'Hearty Tuscan peasant soup of cavolo nero, savoy cabbage, cannellini beans, and rustic country bread with raw olive oil.',
    ingredients: ['Tuscan black kale', 'Cannellini beans', 'Savoy cabbage', 'Carrots', 'Celery', 'Onion', 'Tuscan bread', 'Extra virgin olive oil'],
    preparation: 'Vegetables and beans simmer slowly for over 2 hours, then rest with rustic bread and are gently reheated before serving.',
  },
  d53_2: {
    name: 'Pappardelle with Wild Boar Ragù',
    description: 'Wide fresh egg ribbons tossed with rich wild boar ragù marinated in red wine, rosemary, and juniper berries.',
    ingredients: ['Fresh egg pappardelle', 'Wild boar shoulder', 'Chianti red wine', 'Peeled tomatoes', 'Aromatics', 'Juniper & rosemary'],
    preparation: 'The meat marinates for 12 hours in red wine and herbs, then braises gently for 3 hours until meltingly tender.',
  },
  d53_3: {
    name: 'Tuscan Almond Cantucci',
    description: 'Twice-baked traditional Tuscan biscuits packed with whole roasted almonds and a hint of orange zest.',
    ingredients: ['Type 00 flour', 'Whole unpeeled almonds', 'Sugar', 'Fresh eggs', 'Wildflower honey', 'Orange zest'],
    preparation: 'Loaves are baked once, sliced diagonally while warm, and baked again for their signature crunch.',
  },
  d54_1: {
    name: 'Tortellini in Capon Broth',
    description: 'Tiny handmade Emilian tortellini folded by hand and served in a clear, fragrant slow-simmered broth.',
    ingredients: ['Fresh egg pasta', 'Pork loin', 'Prosciutto crudo', 'Mortadella di Bologna', '24-month Parmigiano Reggiano', 'Capon & beef broth'],
    preparation: 'Each tortellino is shaped by hand on thin egg pasta and cooked directly in clear homemade broth.',
  },
  d54_2: {
    name: 'Tagliatelle al Ragù Bolognese',
    description: 'Hand-rolled egg tagliatelle dressed with authentic slow-cooked Bolognese ragù simmered with wine and tomatoes.',
    ingredients: ['Fresh egg tagliatelle', 'Minced beef', 'Fresh pancetta', 'Celery, carrot & onion soffritto', 'Tomato passata', 'White wine'],
    preparation: 'The ragù simmers covered for 4 hours until velvety and rich, then coats freshly cooked tagliatelle.',
  },
  d54_3: {
    name: 'Emilian Gnocco Fritto & Cured Meats',
    description: 'Light, golden puffed pillows of fried dough served warm alongside a selection of traditional Emilian cured meats.',
    ingredients: ['Type 0 flour', 'Fresh milk', 'Sparkling water', 'Yeast', 'Freshly sliced Emilian salami & cured meats'],
    preparation: 'Thinly rolled dough puffs up in seconds when fried, staying airy and dry, served hot with sliced salumi.',
  },
  d55_1: {
    name: 'Trofie al Pesto Genovese',
    description: 'Fresh twisted Ligurian pasta tossed with vibrant basil pesto, pine nuts, Parmigiano, Pecorino, potatoes, and green beans.',
    ingredients: ['Fresh trofie pasta', 'Genovese basil', 'Italian pine nuts', 'Parmigiano Reggiano', 'Pecorino', 'Extra virgin olive oil', 'Potatoes & green beans'],
    preparation: 'Trofie cook together with diced potatoes and green beans, then are tossed off the heat with fresh cold pesto.',
  },
  d55_2: {
    name: 'Seafood Risotto (Risotto ai Frutti di Mare)',
    description: 'Carnaroli rice toasted and slowly simmered with mussels, clams, prawns, calamari, dry white wine, and fresh parsley.',
    ingredients: ['Carnaroli rice', 'Mussels & clams', 'Prawns', 'Calamari', 'Cherry tomatoes', 'Dry white wine', 'Parsley & garlic'],
    preparation: 'Rice is deglazed with white wine and cooked slowly with filtered shellfish broth, finished with freshly opened seafood.',
  },
  d55_3: {
    name: 'Crispy Calamari & Prawns Fritto Misto',
    description: 'Tender calamari rings and prawns lightly dusted in fine semolina and flash-fried for a crisp, dry finish with fresh lemon.',
    ingredients: ['Fresh calamari', 'Prawns', 'Fine durum semolina', 'High-oleic frying oil', 'Fresh lemon', 'Fine salt'],
    preparation: 'Seafood is patted dry, lightly dusted in semolina right before frying, and served crisp with lemon wedges.',
  },
  d3_1: {
    name: 'Party Jollof Rice',
    description: 'Long-grain rice cooked in a smoky roasted pepper and tomato sauce, served with spiced fried chicken.',
  },
  d3_2: {
    name: 'Suya Beef Skewers',
    description: 'Juicy grilled beef skewers marinated in a spiced roasted peanut blend (Kuli-Kuli), ginger, and chili.',
  },
  d3_3: {
    name: 'Egusi Soup & Pounded Yam',
    description: 'Rich melon-seed stew cooked with leafy greens, dried shrimp, and tender meat, served with smooth hand-pounded yam.',
  },
  d4_1: {
    name: 'Red Thieboudienne',
    description: 'Senegal’s national dish: fragrant tomato rice cooked with fresh grouper, cassava, carrots, cabbage, and eggplant.',
  },
  d4_2: {
    name: 'Yassa au Poulet',
    description: 'Grilled chicken thighs simmered in a zesty caramelized onion sauce with fresh lime juice, mustard, and mild chili.',
  },
  d4_3: {
    name: 'Crispy Fish Pastels',
    description: 'Golden fried savory pastries stuffed with spiced fresh mackerel, served with sweet-and-spicy tomato dipping sauce.',
  },
  d8_1: {
    name: 'Lamb Tagine with Prunes',
    description: 'Melt-in-the-mouth lamb slow-cooked with sweet prunes, toasted almonds, warm Moroccan spices, and sesame.',
  },
  d22_1: {
    name: 'Cape Malay Bobotie',
    description: 'Spiced minced beef bake with dried fruit and raisins, topped with a golden savory egg custard.',
  },
  d22_2: {
    name: 'Chakalaka & Pap',
    description: 'Vibrant spicy relish of stewed beans, carrots, peppers, and warm spices served with creamy white maize pap.',
  },
  d22_3: {
    name: 'Grilled Boerewors Skewers',
    description: 'Traditional South African artisanal spiced beef and pork sausage seasoned with coriander, clove, and nutmeg.',
  },
  d24_1: {
    name: 'Moambe Chicken',
    description: 'Tender chicken braised in a rich palm-nut sauce served with greens and cassava.',
  },
  d25_1: {
    name: 'Lamb Maafe',
    description: 'Slow-cooked lamb stew in a rich, savory roasted peanut and tomato sauce served with steamed white rice.',
  },
  d8_2: {
    name: 'Chicken Pastilla',
    description: 'Sweet-and-savory Moroccan classic: crisp layers of warqa pastry stuffed with shredded spiced chicken, creamy egg, toasted almonds, and cinnamon.',
  },
  d8_3: {
    name: 'Seven-Vegetable Couscous',
    description: 'Hand-rolled traditional couscous topped with a generous medley of garden vegetables simmered in aromatic spiced broth.',
  },
  d13_1: {
    name: 'Beef Zighinì',
    description: 'Spicy Ethiopian beef stew simmered in rich berbere sauce, served with boiled eggs on large spongy injera flatbread.',
  },
  d13_2: {
    name: 'Festive Doro Wat',
    description: 'Rich Ethiopian chicken stew marinated in lemon and slow-cooked with caramelized onion puree and berbere spices, served with boiled eggs and injera.',
  },
  d13_3: {
    name: 'Crispy Lentil Sambusas (Trio)',
    description: 'Golden fried phyllo triangles stuffed with spiced lentils, cumin, garlic, ginger, and fresh coriander.',
  },
  d5_1: {
    name: 'Attiéké with Crispy Fried Fish (Garba)',
    description: 'Light, tangy fermented cassava couscous (Attiéké) served with crispy fried tuna steak, diced red onion, fresh tomatoes, and Ivorian chili.',
  },
  d5_2: {
    name: 'Alloco with Grilled Sea Bream',
    description: 'Sweet golden fried plantain cubes served with whole flame-grilled sea bream, tomato-onion relish, and crushed chili.',
  },
  d5_3: {
    name: 'Chicken Kédjénou',
    description: 'Aromatic Ivorian chicken slow-steamed in a sealed clay pot with eggplant, fresh tomatoes, ginger, and warming herbs.',
  },
  d6_1: {
    name: 'Royal Koshary',
    description: 'Egypt’s beloved comfort bowl of rice, lentils, pasta, and chickpeas topped with spiced tomato sauce and crispy fried onions.',
  },
  d6_2: {
    name: 'Old Cairo Veg Ta’ameya',
    description: 'Crispy golden Egyptian falafel made exclusively with crushed fava beans, fresh coriander, garlic, parsley, and sesame seeds.',
  },
  d6_3: {
    name: 'Honey & Orange Blossom Basbousa',
    description: 'Soft traditional Egyptian semolina cake soaked in warm orange-blossom honey syrup and topped with toasted almonds.',
  },
  d7_1: {
    name: 'Ghanaian Waakye Mix',
    description: 'Fragrant rice and black-eyed peas cooked with sorghum leaves for natural color, served with tender stewed goat meat.',
  },
  d7_2: {
    name: 'Red Red Stew',
    description: 'Hearty black-eyed pea stew slow-cooked in pure red palm oil with fresh tomatoes, served with sweet caramelized fried plantains.',
  },
  d7_3: {
    name: 'Spiced Ghanaian Kelewele',
    description: 'Crispy fried ripe plantain cubes marinated in freshly grated ginger, nutmeg, cayenne pepper, and bright lemon.',
  },
  d21_1: {
    name: 'Swahili Beef Pilau',
    description: 'Fragrant spiced rice cooked with cinnamon, cardamom, cloves, and tender slow-braised beef.',
  },
  d21_2: {
    name: 'Swahili Nyama Choma',
    description: 'Savory grilled meat marinated in Mombasa coastal spices, served with traditional Ugali maize polenta and fresh kachumbari salad.',
  },
  d21_3: {
    name: 'Swahili Beef Samosas (Trio)',
    description: 'Hand-rolled crispy triangular pastries filled with spiced minced beef, onion, parsley, coriander, and fresh ginger.',
  },
  d23_1: {
    name: 'Ndolé with Fresh Prawns',
    description: 'Traditional Cameroonian bitterleaf stew simmered with creamy ground peanut paste, warm spices, and sautéed prawns.',
  },
  d23_2: {
    name: 'Royal Poulet DG',
    description: 'Flavorful marinated chicken sautéed with sweet fried plantains, grilled carrots, bell peppers, and crisp green beans.',
  },
  d23_3: {
    name: 'Cameroonian Beignets & Spiced Beans',
    description: 'Soft golden homemade sweet dough fritters served warm alongside rich, aromatic stewed black bean sauce.',
  },
  d26_1: {
    name: 'Tunisian Fish Couscous',
    description: 'Hand-rolled semolina couscous served with spicy aromatic fish broth and fresh local catch.',
  },
  d26_2: {
    name: 'Tunisian Egg Brik (Duo)',
    description: 'Ultra-crisp golden malsouka pastry triangles stuffed with tuna, capers, runny egg yolk, and fresh parsley.',
  },
  d26_3: {
    name: 'Spicy Merguez Ojja',
    description: 'Eggs poached gently in a rich spiced tomato and green pepper sauce flavored with artisanal Tunisian Harissa and lamb Merguez sausage.',
  },
  d2_1: {
    name: 'Sushi Moriawase (12 pcs)',
    description: 'Curated 12-piece selection of fresh Nigiri and Sashimi prepared with premium-grade fish.',
  },
  d15_1: {
    name: 'Prawn Pad Thai',
    description: 'Wok-tossed rice noodles with juicy prawns, egg, tofu, crisp bean sprouts, tamarind sauce, and crushed roasted peanuts.',
  },
  d16_1: {
    name: 'Classic Bibimbap',
    description: 'Steaming rice bowl topped with sautéed seasoned vegetables, marinated beef, sunny-side-up egg, and spicy gochujang sauce.',
  },
  d17_1: {
    name: 'Butter Chicken',
    description: 'Tandoori-roasted chicken simmered in a rich, velvety spiced tomato, butter, and cream sauce.',
  },
  d18_1: {
    name: 'Lebanese Mezzé Platter',
    description: 'Generous sharing assortment of creamy Hummus, smoky Babaganoush, crispy Falafel, and freshly baked warm pita bread.',
  },
  d19_1: {
    name: 'Pho Bo (Beef Noodle Soup)',
    description: 'Fragrant Vietnamese rice noodle soup in slow-simmered beef broth infused with cinnamon, star anise, and fresh ginger.',
  },
  d20_1: {
    name: 'Pistachio Baklava',
    description: 'Crisp golden layers of handmade phyllo pastry filled with selected pistachios and fragrant blossom honey.',
  },
  d35_1: {
    name: 'Steamed Pork Dumplings',
    description: 'Handmade steamed dumplings filled with seasoned pork, fresh ginger, and scallions, served with soy and black vinegar.',
  },
  d10_1: {
    name: 'Tacos Al Pastor',
    description: 'Achiote-marinated spiced pork served on warm corn tortillas with sweet pineapple, fresh cilantro, and diced onion.',
  },
  d29_1: {
    name: 'Argentine Empanadas Trio',
    description: 'Selection of three baked Argentine empanadas: spiced Salteña beef, sweet corn humita, and ham & melted cheese.',
  },
  d12_1: {
    name: 'Complete Brazilian Feijoada',
    description: 'Traditional slow-cooked black bean stew with choice cuts of pork, served with steamed rice, toasted farofa, orange, and greens.',
  },
  d14_1: {
    name: 'Classic Peruvian Ceviche',
    description: 'Fresh white fish cured in bright lime "leche de tigre" with chili, crisp red onion, and fresh cilantro.',
  },
  d30_1: {
    name: '12-Hour Pulled Pork Sandwich',
    description: 'Pork shoulder slow-smoked for 12 hours, hand-pulled and served on a soft bun with smoky BBQ sauce and crunchy coleslaw.',
  },
  d24_2: {
    name: 'Liboke de Poisson (Banana-Leaf Fish)',
    description: 'Fresh whole fish baked in fragrant wild banana leaves with cherry tomatoes, garlic, onion, and fresh ginger.',
  },
  d24_3: {
    name: 'Warm Cassava Fufu & Mikate',
    description: 'Traditional smooth cassava fufu served with crispy golden Congolese vanilla-scented mikate fritters.',
  },
  d25_2: {
    name: 'Malian Citrus Fish Yassa',
    description: 'Fresh lemon-marinated fish fillet simmered with sweet caramelized golden onions, served with boiled plantain mash.',
  },
  d25_3: {
    name: 'Steamed Widjila Brioche',
    description: 'Unique soft steamed bread cooked over spiced tomato and wild herb sauce.',
  },
  d40_1: {
    name: 'Aromatic Somali Bariis Iskukaris',
    description: 'Fragrant basmati rice spiced with traditional Xawaash blend (cumin, cardamom, cloves), sweet raisins, crispy onions, and tender lamb stew.',
  },
  d40_2: {
    name: 'Crispy Somali Beef Sambusas (Trio)',
    description: 'Hand-folded fried pastries stuffed with finely spiced minced beef, red onion, garlic, cumin, and coriander.',
  },
  d41_1: {
    name: 'Traditional Madagascan Romazava',
    description: 'Madagascar’s iconic national beef stew cooked with fresh ginger, garlic, and mildly peppery aromatic greens.',
  },
  d41_2: {
    name: 'Madagascan Coconut & Vanilla Chicken',
    description: 'Free-range chicken simmered gently in creamy coconut milk, fresh ginger, golden turmeric, and fragrant Bourbon vanilla.',
  },
};

const DISH_TRANSLATIONS_BY_NAME_EN: Record<string, DishTranslationEn> = {
  'grigliata mista alla brace': {
    name: 'Mixed Charcoal Grill',
    description: 'Generous selection of flame-grilled meats: artisanal sausage, pork ribs, chop, and herb-marinated chicken skewer served with roasted potatoes.',
  },
  'piadina di carne stile kebab': {
    name: 'Kebab-Style Meat Piadina Wrap',
    description: 'Warm artisanal flatbread wrap filled with spiced griddled kebab-style meat strips, crisp lettuce, fresh tomatoes, red onion, and homemade yogurt sauce.',
  },
  'specialità della casa': {
    name: 'House Specialty',
    description: 'Authentic homemade specialty prepared fresh to order by the chef.',
  },
  'specialità tradizionale della casa': {
    name: 'Traditional House Specialty',
    description: 'Traditional family recipe cooked fresh to order with local ingredients.',
  },
};

// Indice rapido anche per nome italiano normalizzato (così traduce anche piatti con ID Firestore diversi)
Object.values(DISH_TRANSLATIONS_EN).forEach((entry) => {
  if (entry.name) {
    DISH_TRANSLATIONS_BY_NAME_EN[entry.name.trim().toLowerCase()] = entry;
  }
});

export const getLocalizedDish = <T extends Dish>(dish: T, lang: Language): T => {
  if (lang !== 'en') return dish;
  const byId = DISH_TRANSLATIONS_EN[dish.id];
  const byName = DISH_TRANSLATIONS_BY_NAME_EN[(dish.name || '').trim().toLowerCase()];
  const trDish = byId || byName;
  if (!trDish) return dish;
  return {
    ...dish,
    ...(trDish.name ? { name: trDish.name } : {}),
    ...(trDish.description ? { description: trDish.description } : {}),
    ...(trDish.ingredients ? { ingredients: trDish.ingredients } : {}),
    ...(trDish.preparation ? { preparation: trDish.preparation } : {}),
  };
};

export const getLocalizedChef = <T extends Chef>(chef: T, lang: Language): T => {
  if (lang !== 'en') return chef;
  const trChef = CHEF_TRANSLATIONS_EN[chef.id];
  return {
    ...chef,
    ...(chef.countryName ? { countryName: translateCountryName(chef.countryName, lang) } : {}),
    ...(trChef?.bio ? { bio: trChef.bio } : {}),
    ...(trChef?.fullBio ? { fullBio: trChef.fullBio } : {}),
    ...(trChef?.specialties ? { specialties: trChef.specialties } : {}),
    dishes: Array.isArray(chef.dishes) ? chef.dishes.map((d) => getLocalizedDish(d, lang)) : [],
  };
};
