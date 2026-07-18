const express = require('express');
const router = express.Router();
const MenuItem = require('../models/MenuItem');
const { protect, adminOnly } = require('../middleware/auth');

router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (!req.query.all) filter.isAvailable = true;
    if (req.query.category) filter.category = req.query.category;
    if (req.query.cuisine) filter.cuisine = { $regex: req.query.cuisine, $options: 'i' };
    if (req.query.popular) filter.isPopular = true;

    // Search by name or description
    if (req.query.search) {
      filter.$or = [
        { name: { $regex: req.query.search, $options: 'i' } },
        { description: { $regex: req.query.search, $options: 'i' } },
      ];
    }

    // Price range filter
    if (req.query.minPrice || req.query.maxPrice) {
      filter.price = {};
      if (req.query.minPrice) filter.price.$gte = Number(req.query.minPrice);
      if (req.query.maxPrice) filter.price.$lte = Number(req.query.maxPrice);
    }

    // Sort options: price_asc, price_desc, prep_asc (delivery time), default
    let sort = { isPopular: -1, createdAt: -1 };
    if (req.query.sort === 'price_asc') sort = { price: 1 };
    else if (req.query.sort === 'price_desc') sort = { price: -1 };
    else if (req.query.sort === 'prep_asc') sort = { preparationTime: 1 };

    const items = await MenuItem.find(filter).sort(sort);
    res.json({ success: true, count: items.length, items });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const item = await MenuItem.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    res.json({ success: true, item });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/', protect, adminOnly, async (req, res) => {
  try {
    const item = await MenuItem.create(req.body);
    res.status(201).json({ success: true, item });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.put('/:id', protect, adminOnly, async (req, res) => {
  try {
    const item = await MenuItem.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    res.json({ success: true, item });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

router.delete('/:id', protect, adminOnly, async (req, res) => {
  try {
    await MenuItem.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Dish deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/menu/seed/init
router.post('/seed/init', async (req, res) => {
  try {
    await MenuItem.deleteMany({});
    const items = [
      // STARTERS
      { name: 'Paneer Tikka',         category: 'starters', price: 320, emoji: '🧀', preparationTime: 20, isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Cottage cheese cubes marinated in spiced yogurt, chargrilled in clay tandoor. Served with mint chutney.', image: 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=600&q=80' },
      { name: 'Chicken Seekh Kebab',  category: 'starters', price: 380, emoji: '🍢', preparationTime: 25, isPopular: true,  tags: [],              isAvailable: true, description: 'Spiced minced chicken shaped on skewers and grilled over live charcoal. Smoky and juicy.', image: 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=600&q=80' },
      { name: 'Samosa (2 pcs)',        category: 'starters', price: 120, emoji: '🥟', preparationTime: 10, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Golden crispy pastry filled with spiced potato and green peas. Served with tamarind chutney.', image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=600&q=80' },
      { name: 'Fish Amritsari',        category: 'starters', price: 420, emoji: '🐟', preparationTime: 20, isPopular: true,  tags: [],              isAvailable: true, description: 'Batter-fried river fish with carom seeds, ginger and green chilli — a Punjabi street-food legend.', image: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=600&q=80' },
      { name: 'Hara Bhara Kebab',      category: 'starters', price: 240, emoji: '🟢', preparationTime: 18, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Pan-fried patties of spinach, green peas and potato, lightly spiced with green chillies.', image: 'https://images.unsplash.com/photo-1574894709920-11b28e7367e3?w=600&q=80' },
      { name: 'Dahi Puri (6 pcs)',     category: 'starters', price: 160, emoji: '🫙', preparationTime: 8,  isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Crispy hollow puris filled with spiced potato, sweet yogurt, tamarind and coriander chutney.', image: 'https://images.unsplash.com/photo-1606491956689-2ea866880c84?w=600&q=80' },
      { name: 'Tandoori Mushroom',     category: 'starters', price: 280, emoji: '🍄', preparationTime: 15, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Button mushrooms marinated in yogurt and spices, roasted in tandoor. Earthy and smoky.', image: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&q=80' },
      { name: 'Crispy Chicken Wings',  category: 'starters', price: 360, emoji: '🍗', preparationTime: 22, isPopular: true,  tags: [],              isAvailable: true, description: 'Crispy fried chicken wings tossed in a spicy masala glaze. Finger-licking good.', image: 'https://images.unsplash.com/photo-1527477396000-e27163b481c2?w=600&q=80' },
      // SOUPS
      { name: 'Tomato Shorba',         category: 'soups', price: 140, emoji: '🍅', preparationTime: 10, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Smooth Indian-spiced tomato soup tempered with cumin and fresh coriander. Light and warming.', image: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?w=600&q=80' },
      { name: 'Sweet Corn Soup',       category: 'soups', price: 160, emoji: '🌽', preparationTime: 12, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Creamy sweet corn soup with crunchy vegetables and a touch of white pepper.', image: 'https://images.unsplash.com/photo-1603105037880-880cd4edfb0d?w=600&q=80' },
      { name: 'Chicken Hot & Sour',    category: 'soups', price: 180, emoji: '🍲', preparationTime: 12, isPopular: false, tags: [],              isAvailable: true, description: 'Indo-Chinese hot and sour soup with shredded chicken, mushrooms and silken tofu.', image: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=600&q=80' },
      { name: 'Lentil (Dal) Soup',     category: 'soups', price: 150, emoji: '🫘', preparationTime: 15, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Hearty yellow lentil soup spiced with turmeric, cumin and finished with a ghee tadka.', image: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?w=600&q=80' },
      // MAINS
      { name: 'Butter Chicken',        category: 'mains', price: 420, emoji: '🍗', preparationTime: 25, isPopular: true,  tags: [],              isAvailable: true, description: 'Tender chicken in a velvety tomato-cream sauce, slow-cooked with butter and aromatic spices.', image: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=600&q=80' },
      { name: 'Dal Makhani',           category: 'mains', price: 280, emoji: '🫘', preparationTime: 20, isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Overnight slow-cooked black lentils in butter and cream — the soul of Punjabi cuisine.', image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=600&q=80' },
      { name: 'Chicken Biryani',       category: 'mains', price: 480, emoji: '🍚', preparationTime: 35, isPopular: true,  tags: [],              isAvailable: true, description: 'Fragrant basmati rice layered with spiced chicken, saffron and crispy golden onions. Slow dum cooked.', image: 'https://images.unsplash.com/photo-1563379091339-03246963d951?w=600&q=80' },
      { name: 'Mutton Rogan Josh',     category: 'mains', price: 560, emoji: '🥩', preparationTime: 45, isPopular: true,  tags: [],              isAvailable: true, description: 'Kashmiri slow-cooked mutton in a rich, fiery sauce of Kashmiri chillies and whole spices.', image: 'https://images.unsplash.com/photo-1545247181-516773cae754?w=600&q=80' },
      { name: 'Palak Paneer',          category: 'mains', price: 300, emoji: '🥬', preparationTime: 20, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Velvety spinach gravy with soft paneer cubes, tempered with garlic and whole cumin.', image: 'https://images.unsplash.com/photo-1618449840665-9ed506d73a34?w=600&q=80' },
      { name: 'Paneer Butter Masala',  category: 'mains', price: 340, emoji: '🧀', preparationTime: 22, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Soft paneer in a rich tomato-cashew cream gravy. Mild, aromatic and satisfying.', image: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=600&q=80' },
      { name: 'Prawn Masala',          category: 'mains', price: 520, emoji: '🦐', preparationTime: 25, isPopular: true,  tags: [],              isAvailable: true, description: 'Juicy coastal prawns in a tangy onion-tomato masala with goan-style spices.', image: 'https://images.unsplash.com/photo-1625944525533-473f1a3d54e7?w=600&q=80' },
      { name: 'Chole Bhature',         category: 'mains', price: 220, emoji: '🍞', preparationTime: 20, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Spicy Punjabi chickpea curry served with two fluffy deep-fried bhature.', image: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=600&q=80' },
      { name: 'Veg Biryani',           category: 'mains', price: 320, emoji: '🍛', preparationTime: 30, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Aromatic saffron basmati with seasonal vegetables, nuts and fragrant whole spices. Dum cooked.', image: 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=600&q=80' },
      { name: 'Lamb Korma',            category: 'mains', price: 580, emoji: '🫕', preparationTime: 45, isPopular: false, tags: [],              isAvailable: true, description: 'Tender lamb in a luxurious cashew-cream sauce perfumed with cardamom and rose water.', image: 'https://images.unsplash.com/photo-1574894709920-11b28e7367e3?w=600&q=80' },
      { name: 'Kadhai Chicken',        category: 'mains', price: 440, emoji: '🍗', preparationTime: 25, isPopular: false, tags: [],              isAvailable: true, description: 'Chicken stir-cooked in a wok with capsicum, onion and bold whole spices. Semi-dry and fiery.', image: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=600&q=80' },
      { name: 'Kerala Fish Curry',     category: 'mains', price: 460, emoji: '🐟', preparationTime: 25, isPopular: false, tags: [],              isAvailable: true, description: 'Kerala-style fish curry in a tangy coconut milk sauce with raw mango and curry leaves.', image: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=600&q=80' },
      { name: 'Egg Curry',             category: 'mains', price: 260, emoji: '🥚', preparationTime: 18, isPopular: false, tags: [],              isAvailable: true, description: 'Hard-boiled eggs simmered in a spiced onion-tomato gravy. Comforting and hearty.', image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=600&q=80' },
      { name: 'Methi Malai Paneer',    category: 'mains', price: 360, emoji: '🌿', preparationTime: 22, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Paneer in a creamy fenugreek sauce. Mildly bitter, beautifully balanced with cream.', image: 'https://images.unsplash.com/photo-1618449840665-9ed506d73a34?w=600&q=80' },
      // TANDOOR SPECIALS
      { name: 'Tandoori Chicken Half', category: 'tandoor', price: 460, emoji: '🍗', preparationTime: 30, isPopular: true,  tags: [],              isAvailable: true, description: 'Half chicken marinated overnight in yogurt and spices, roasted in clay tandoor until perfectly charred.', image: 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=600&q=80' },
      { name: 'Murgh Malai Tikka',     category: 'tandoor', price: 420, emoji: '🍢', preparationTime: 25, isPopular: true,  tags: [],              isAvailable: true, description: 'Chicken cubes in a creamy cashew-cheese marinade, tandoor roasted. Melt-in-mouth texture.', image: 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=600&q=80' },
      { name: 'Achari Paneer Tikka',   category: 'tandoor', price: 340, emoji: '🧀', preparationTime: 22, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Paneer cubes in pickling spices and mustard marinade, chargrilled in tandoor.', image: 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=600&q=80' },
      { name: 'Tandoori Prawns',       category: 'tandoor', price: 580, emoji: '🦐', preparationTime: 20, isPopular: false, tags: [],              isAvailable: true, description: 'Jumbo prawns marinated in carom seeds and chilli paste, flame-roasted in tandoor.', image: 'https://images.unsplash.com/photo-1625944525533-473f1a3d54e7?w=600&q=80' },
      // BREADS
      { name: 'Garlic Naan',    category: 'breads', price: 80,  emoji: '🫓', preparationTime: 10, isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Leavened tandoor-baked bread topped with roasted garlic and fresh coriander butter.', image: 'https://images.unsplash.com/photo-1619894991209-9f9694be0b44?w=600&q=80' },
      { name: 'Butter Naan',    category: 'breads', price: 60,  emoji: '🫓', preparationTime: 10, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Soft pillowy leavened bread baked in clay tandoor, finished with salted butter.', image: 'https://images.unsplash.com/photo-1619894991209-9f9694be0b44?w=600&q=80' },
      { name: 'Laccha Paratha', category: 'breads', price: 70,  emoji: '🫓', preparationTime: 10, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Multi-layered flaky whole wheat bread cooked on tawa with generous ghee.', image: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=600&q=80' },
      { name: 'Stuffed Kulcha', category: 'breads', price: 100, emoji: '🫓', preparationTime: 15, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Tandoor-baked leavened bread stuffed with spiced potato and onion filling.', image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=600&q=80' },
      { name: 'Missi Roti',     category: 'breads', price: 55,  emoji: '🫓', preparationTime: 10, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Rustic whole wheat and gram flour flatbread seasoned with spices and fresh fenugreek.', image: 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=600&q=80' },
      { name: 'Puri (3 pcs)',   category: 'breads', price: 60,  emoji: '🫓', preparationTime: 8,  isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Light puffed deep-fried whole wheat bread. Best with curry or halwa.', image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=600&q=80' },
      // RICE
      { name: 'Jeera Rice',       category: 'rice', price: 150, emoji: '🍚', preparationTime: 15, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Aged basmati tempered with cumin seeds, ghee, bay leaf and green cardamom.', image: 'https://images.unsplash.com/photo-1536304993881-ff86e0c9e6b5?w=600&q=80' },
      { name: 'Steamed Basmati', category: 'rice', price: 120, emoji: '🍚', preparationTime: 12, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Fluffy long-grain aged basmati rice, perfectly steamed.', image: 'https://images.unsplash.com/photo-1536304993881-ff86e0c9e6b5?w=600&q=80' },
      { name: 'Peas Pulao',      category: 'rice', price: 180, emoji: '🍛', preparationTime: 18, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Fragrant basmati cooked with green peas, whole spices and a hint of rose water.', image: 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=600&q=80' },
      // DESSERTS
      { name: 'Gulab Jamun',         category: 'desserts', price: 120, emoji: '🍮', preparationTime: 5,  isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Melt-in-mouth milk-solid dumplings soaked in warm rose-flavoured sugar syrup.', image: 'https://images.unsplash.com/photo-1588195538326-c5b1e9f80a1b?w=600&q=80' },
      { name: 'Rasmalai',            category: 'desserts', price: 160, emoji: '🍨', preparationTime: 5,  isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Soft cottage cheese discs in chilled saffron and cardamom cream milk.', image: 'https://images.unsplash.com/photo-1571197119669-e7e4f3e2c9d8?w=600&q=80' },
      { name: 'Kulfi Falooda',       category: 'desserts', price: 180, emoji: '🍦', preparationTime: 5,  isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Pistachio Indian ice cream with rose syrup, basil seeds and vermicelli noodles.', image: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=600&q=80' },
      { name: 'Gajar Ka Halwa',      category: 'desserts', price: 140, emoji: '🥕', preparationTime: 5,  isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Slow-cooked carrot fudge pudding with ghee, condensed milk and green cardamom.', image: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=600&q=80' },
      { name: 'Chocolate Lava Cake', category: 'desserts', price: 220, emoji: '🍫', preparationTime: 12, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Warm dark chocolate cake with a molten centre. Served with vanilla ice cream.', image: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=600&q=80' },
      { name: 'Phirni',              category: 'desserts', price: 130, emoji: '🍚', preparationTime: 5,  isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Chilled ground rice pudding in earthen pots, flavoured with rose and saffron.', image: 'https://images.unsplash.com/photo-1571197119669-e7e4f3e2c9d8?w=600&q=80' },
      { name: 'Shahi Tukda',         category: 'desserts', price: 150, emoji: '🍞', preparationTime: 8,  isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Mughal royal bread pudding — fried bread soaked in sugar syrup and topped with rabri.', image: 'https://images.unsplash.com/photo-1588195538326-c5b1e9f80a1b?w=600&q=80' },
      // DRINKS
      { name: 'Mango Lassi',      category: 'drinks', price: 120, emoji: '🥭', preparationTime: 5, isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Thick yogurt blended with ripe Alphonso mangoes and a pinch of cardamom.', image: 'https://images.unsplash.com/photo-1626200419199-391ae4be7a41?w=600&q=80' },
      { name: 'Masala Chai',      category: 'drinks', price: 60,  emoji: '☕', preparationTime: 5, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Fragrant spiced tea with ginger, cardamom, cinnamon and whole milk.', image: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=600&q=80' },
      { name: 'Fresh Lime Soda',  category: 'drinks', price: 80,  emoji: '🍋', preparationTime: 3, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Freshly squeezed lime with chilled soda — choose sweet, salted or masala.', image: 'https://images.unsplash.com/photo-1523371054106-bbf80586c38c?w=600&q=80' },
      { name: 'Sweet Lassi',      category: 'drinks', price: 100, emoji: '🥛', preparationTime: 5, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Chilled beaten yogurt with sugar, rose water and a hint of cardamom.', image: 'https://images.unsplash.com/photo-1626200419199-391ae4be7a41?w=600&q=80' },
      { name: 'Rose Sharbat',     category: 'drinks', price: 90,  emoji: '🌹', preparationTime: 3, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Chilled rose petal syrup with basil seeds and cold milk. A Mughal court classic.', image: 'https://images.unsplash.com/photo-1536304993881-ff86e0c9e6b5?w=600&q=80' },
      { name: 'Nimbu Pani',       category: 'drinks', price: 70,  emoji: '🍋', preparationTime: 3, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Classic Indian lemonade with black salt, roasted cumin and fresh mint.', image: 'https://images.unsplash.com/photo-1523371054106-bbf80586c38c?w=600&q=80' },
      { name: 'Cold Coffee',      category: 'drinks', price: 140, emoji: '☕', preparationTime: 5, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Creamy blended iced coffee with milk and a scoop of vanilla ice cream.', image: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=600&q=80' },
      { name: 'Virgin Mojito',    category: 'drinks', price: 130, emoji: '🍹', preparationTime: 5, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Fresh mint, lime and sugar muddled with soda water and crushed ice.', image: 'https://images.unsplash.com/photo-1523371054106-bbf80586c38c?w=600&q=80' },
      { name: 'Watermelon Juice', category: 'drinks', price: 110, emoji: '🍉', preparationTime: 4, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Fresh cold-pressed watermelon juice with a squeeze of lime and rock salt.', image: 'https://images.unsplash.com/photo-1536304993881-ff86e0c9e6b5?w=600&q=80' },

      // ── SOUTH INDIAN ────────────────────────────────────────────────────────
      { name: 'Masala Dosa',               category: 'mains',    price: 180, emoji: '🥞', preparationTime: 15, isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Crispy rice-lentil crepe filled with spiced potato masala. Served with coconut chutney and sambar.', image: 'https://images.unsplash.com/photo-1630409351217-bc4c5a0d39c4?w=600&q=80' },
      { name: 'Idli Sambar (4 pcs)',        category: 'mains',    price: 120, emoji: '🍥', preparationTime: 10, isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Steamed fluffy rice cakes served with piping hot lentil sambar and fresh coconut chutney.', image: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=600&q=80' },
      { name: 'Medu Vada (2 pcs)',          category: 'starters', price: 100, emoji: '🍩', preparationTime: 12, isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Crispy golden lentil doughnuts with a soft interior. Served with sambar and coconut chutney.', image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=600&q=80' },
      { name: 'Rava Dosa',                  category: 'mains',    price: 160, emoji: '🥞', preparationTime: 12, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Thin, lacy crispy crepe made from semolina — delicately flavoured with cumin and green chilli.', image: 'https://images.unsplash.com/photo-1630409351217-bc4c5a0d39c4?w=600&q=80' },
      { name: 'Uttapam',                    category: 'mains',    price: 150, emoji: '🥞', preparationTime: 15, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Thick rice pancake topped with onions, tomatoes, coriander and green chillies.', image: 'https://images.unsplash.com/photo-1630409351217-bc4c5a0d39c4?w=600&q=80' },
      { name: 'Pongal',                     category: 'mains',    price: 130, emoji: '🍚', preparationTime: 15, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Slow-cooked rice and moong dal with black pepper, cumin and ghee. A Tamil breakfast staple.', image: 'https://images.unsplash.com/photo-1536304993881-ff86e0c9e6b5?w=600&q=80' },
      { name: 'Chettinad Chicken Curry',    category: 'mains',    price: 400, emoji: '🍗', preparationTime: 30, isPopular: true,  tags: [],              isAvailable: true, description: 'Fiery Chettinad-style chicken curry with freshly ground kalpasi, marathi mokku and star anise.', image: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=600&q=80' },
      { name: 'Sambar',                     category: 'mains',    price: 100, emoji: '🍲', preparationTime: 15, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Classic tangy lentil stew tempered with mustard seeds, dried red chillies and curry leaves.', image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=600&q=80' },
      { name: 'Rasam',                      category: 'soups',    price: 80,  emoji: '🍵', preparationTime: 10, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Thin, tangy pepper-tomato broth with tamarind and curry leaves. South Indian soul food.', image: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?w=600&q=80' },
      { name: 'Coconut Rice',               category: 'rice',     price: 140, emoji: '🥥', preparationTime: 12, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Fluffy rice tossed with fresh coconut, mustard seeds, chana dal, curry leaves and green chillies.', image: 'https://images.unsplash.com/photo-1536304993881-ff86e0c9e6b5?w=600&q=80' },
      { name: 'Tamarind Rice',              category: 'rice',     price: 130, emoji: '🍚', preparationTime: 12, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Tangy tamarind-infused rice tempered with groundnuts, sesame and aromatic spices.', image: 'https://images.unsplash.com/photo-1536304993881-ff86e0c9e6b5?w=600&q=80' },
      { name: 'Lemon Rice',                 category: 'rice',     price: 130, emoji: '🍋', preparationTime: 10, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Citrusy rice with mustard seeds, turmeric, groundnuts and fresh lemon.', image: 'https://images.unsplash.com/photo-1536304993881-ff86e0c9e6b5?w=600&q=80' },
      { name: 'Curd Rice',                  category: 'rice',     price: 110, emoji: '🍚', preparationTime: 8,  isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Chilled rice blended with yogurt, tempered with mustard seeds, green chillies and pomegranate.', image: 'https://images.unsplash.com/photo-1536304993881-ff86e0c9e6b5?w=600&q=80' },
      { name: 'Kerala Prawn Biryani',       category: 'rice',     price: 480, emoji: '🍚', preparationTime: 35, isPopular: true,  tags: [],              isAvailable: true, description: 'Fragrant basmati rice layered with spiced prawns, coconut milk and crispy onions.', image: 'https://images.unsplash.com/photo-1563379091339-03246963d951?w=600&q=80' },
      { name: 'Chettinad Chicken Biryani',  category: 'rice',     price: 460, emoji: '🍛', preparationTime: 40, isPopular: true,  tags: [],              isAvailable: true, description: 'Aromatic biryani with Chettinad-spiced chicken, stone flower and kewra water.', image: 'https://images.unsplash.com/photo-1563379091339-03246963d951?w=600&q=80' },
      { name: 'Appam with Stew',            category: 'mains',    price: 220, emoji: '🥞', preparationTime: 20, isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Lacy rice hoppers with a fluffy centre, served with mild vegetable coconut milk stew.', image: 'https://images.unsplash.com/photo-1630409351217-bc4c5a0d39c4?w=600&q=80' },
      { name: 'Payasam',                    category: 'desserts', price: 130, emoji: '🍮', preparationTime: 10, isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Creamy vermicelli pudding with jaggery, cardamom, cashews and raisins fried in ghee.', image: 'https://images.unsplash.com/photo-1588195538326-c5b1e9f80a1b?w=600&q=80' },
      { name: 'Filter Coffee',              category: 'drinks',   price: 60,  emoji: '☕', preparationTime: 5,  isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Strong decoction blended with frothed milk in traditional davara-tumbler. South India in a cup.', image: 'https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=600&q=80' },

      // ── CHINESE ─────────────────────────────────────────────────────────────
      { name: 'Veg Manchurian',             category: 'starters', price: 220, emoji: '🥦', preparationTime: 18, isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Crispy vegetable balls in a spicy, tangy Manchurian sauce with spring onions and garlic.', image: 'https://images.unsplash.com/photo-1574894709920-11b28e7367e3?w=600&q=80' },
      { name: 'Chicken Manchurian',         category: 'starters', price: 280, emoji: '🍗', preparationTime: 20, isPopular: true,  tags: [],              isAvailable: true, description: 'Crispy chicken pieces tossed in a bold Indo-Chinese Manchurian sauce with ginger and garlic.', image: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=600&q=80' },
      { name: 'Chilli Chicken',             category: 'starters', price: 300, emoji: '🌶', preparationTime: 20, isPopular: true,  tags: [],              isAvailable: true, description: 'Crispy chicken tossed with capsicum, green chillies and bold Indo-Chinese sauces.', image: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=600&q=80' },
      { name: 'Paneer Chilli',              category: 'starters', price: 260, emoji: '🧀', preparationTime: 18, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Crispy paneer tossed with capsicum, onions and spicy Indo-Chinese sauces.', image: 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=600&q=80' },
      { name: 'Veg Fried Rice',             category: 'rice',     price: 200, emoji: '🍳', preparationTime: 15, isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Wok-tossed rice with fresh vegetables, soy sauce, spring onions and sesame oil.', image: 'https://images.unsplash.com/photo-1536304993881-ff86e0c9e6b5?w=600&q=80' },
      { name: 'Chicken Fried Rice',         category: 'rice',     price: 260, emoji: '🍳', preparationTime: 15, isPopular: true,  tags: [],              isAvailable: true, description: 'Wok-tossed rice with tender chicken strips, egg, spring onions and soy sauce.', image: 'https://images.unsplash.com/photo-1563379091339-03246963d951?w=600&q=80' },
      { name: 'Schezwan Fried Rice',        category: 'rice',     price: 230, emoji: '🍚', preparationTime: 15, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Fiery wok-tossed rice in Schezwan sauce with vegetables and egg.', image: 'https://images.unsplash.com/photo-1536304993881-ff86e0c9e6b5?w=600&q=80' },
      { name: 'Hakka Noodles',              category: 'mains',    price: 220, emoji: '🍜', preparationTime: 15, isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Tossed thin noodles with mixed vegetables, soy sauce and sesame oil. Indo-Chinese classic.', image: 'https://images.unsplash.com/photo-1569050467447-ce54b3bbc37d?w=600&q=80' },
      { name: 'Chilli Garlic Noodles',      category: 'mains',    price: 230, emoji: '🍜', preparationTime: 15, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Noodles tossed in a spicy chilli-garlic sauce with mixed vegetables.', image: 'https://images.unsplash.com/photo-1569050467447-ce54b3bbc37d?w=600&q=80' },
      { name: 'Hot & Sour Soup',            category: 'soups',    price: 160, emoji: '🍲', preparationTime: 12, isPopular: false, tags: [],              isAvailable: true, description: 'Classic Indo-Chinese soup with vegetables, vinegar, chilli and silken tofu.', image: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=600&q=80' },

      // ── ITALIAN ─────────────────────────────────────────────────────────────
      { name: 'Margherita Pizza',           category: 'mains',    price: 320, emoji: '🍕', preparationTime: 20, isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Classic thin-crust pizza with San Marzano tomato sauce, fresh mozzarella and basil.', image: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=600&q=80' },
      { name: 'Pepperoni Pizza',            category: 'mains',    price: 400, emoji: '🍕', preparationTime: 20, isPopular: true,  tags: [],              isAvailable: true, description: 'Loaded with spicy pepperoni slices on a rich tomato base with melted mozzarella.', image: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=600&q=80' },
      { name: 'Spaghetti Carbonara',        category: 'mains',    price: 380, emoji: '🍝', preparationTime: 18, isPopular: true,  tags: [],              isAvailable: true, description: 'Creamy egg and Parmesan sauce with crispy pancetta on al dente spaghetti.', image: 'https://images.unsplash.com/photo-1612874742237-6526221588e3?w=600&q=80' },
      { name: 'Penne Arrabbiata',           category: 'mains',    price: 320, emoji: '🍝', preparationTime: 18, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Penne pasta in a fiery tomato and garlic sauce — simple, bold and delicious.', image: 'https://images.unsplash.com/photo-1612874742237-6526221588e3?w=600&q=80' },
      { name: 'Mushroom Risotto',           category: 'mains',    price: 380, emoji: '🍄', preparationTime: 25, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Creamy Arborio rice with wild mushrooms, white wine, Parmesan and truffle oil.', image: 'https://images.unsplash.com/photo-1476124369491-e7addf5db371?w=600&q=80' },
      { name: 'Garlic Bread',               category: 'breads',   price: 120, emoji: '🥖', preparationTime: 8,  isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Toasted baguette with herb butter, roasted garlic and fresh parsley.', image: 'https://images.unsplash.com/photo-1619894991209-9f9694be0b44?w=600&q=80' },
      { name: 'Tiramisu',                   category: 'desserts', price: 260, emoji: '🍰', preparationTime: 5,  isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Classic Italian dessert with espresso-soaked ladyfingers and mascarpone cream.', image: 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=600&q=80' },

      // ── NORTH INDIAN ────────────────────────────────────────────────────────
      { name: 'Shahi Paneer',               category: 'mains',    price: 360, emoji: '🧀', preparationTime: 22, isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Paneer in a rich, creamy cashew-tomato gravy with saffron and aromatic whole spices.', image: 'https://images.unsplash.com/photo-1618449840665-9ed506d73a34?w=600&q=80' },
      { name: 'Chicken Tikka Masala',       category: 'mains',    price: 440, emoji: '🍗', preparationTime: 25, isPopular: true,  tags: [],              isAvailable: true, description: 'Tender chicken tikka in a smoky, creamy tomato-based masala gravy.', image: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=600&q=80' },
      { name: 'Sarson Ka Saag',             category: 'mains',    price: 280, emoji: '🥬', preparationTime: 30, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Slow-cooked mustard and spinach greens from Punjab. Best with makki roti.', image: 'https://images.unsplash.com/photo-1618449840665-9ed506d73a34?w=600&q=80' },
      { name: 'Pindi Chole',                category: 'mains',    price: 260, emoji: '🫘', preparationTime: 20, isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Dry-spiced Punjabi chickpea curry cooked with anardana and bold whole spices.', image: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=600&q=80' },
      { name: 'Rajma Chawal',               category: 'rice',     price: 240, emoji: '🍚', preparationTime: 20, isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Slow-cooked red kidney bean curry served with steamed basmati. A Punjabi Sunday staple.', image: 'https://images.unsplash.com/photo-1536304993881-ff86e0c9e6b5?w=600&q=80' },
      { name: 'Amritsari Kulcha',           category: 'breads',   price: 120, emoji: '🫓', preparationTime: 15, isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Tandoor-baked stuffed bread with spiced potato and onion filling.', image: 'https://images.unsplash.com/photo-1619894991209-9f9694be0b44?w=600&q=80' },
      { name: 'Dahi Bhalla',                category: 'starters', price: 160, emoji: '🫙', preparationTime: 8,  isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Soft lentil dumplings in creamy yogurt with tamarind, coriander and spice powders.', image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=600&q=80' },

      // ── FAST FOOD ───────────────────────────────────────────────────────────
      { name: 'Veg Burger',                 category: 'starters', price: 180, emoji: '🍔', preparationTime: 10, isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Crispy aloo tikki patty with lettuce, tomato, cheese and chipotle mayo in a toasted bun.', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&q=80' },
      { name: 'Chicken Burger',             category: 'starters', price: 240, emoji: '🍔', preparationTime: 12, isPopular: true,  tags: [],              isAvailable: true, description: 'Juicy grilled chicken breast with coleslaw, pickles and garlic mayo in a sesame bun.', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&q=80' },
      { name: 'French Fries',               category: 'starters', price: 140, emoji: '🍟', preparationTime: 8,  isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Golden crispy fries seasoned with sea salt and our house spice blend. Served with dips.', image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=600&q=80' },
      { name: 'Loaded Fries',               category: 'starters', price: 200, emoji: '🍟', preparationTime: 10, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Crispy fries topped with melted cheese, jalapeños, sour cream and spring onions.', image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=600&q=80' },
      { name: 'Chicken Wrap',               category: 'mains',    price: 260, emoji: '🌯', preparationTime: 12, isPopular: true,  tags: [],              isAvailable: true, description: 'Grilled chicken strips with lettuce, tomato, cheese and chipotle sauce in a flour tortilla.', image: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?w=600&q=80' },
      { name: 'Paneer Wrap',                category: 'mains',    price: 220, emoji: '🌯', preparationTime: 10, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Tandoori paneer with mint chutney, onions and coriander in a warm rumali roti.', image: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?w=600&q=80' },
      { name: 'Onion Rings',                category: 'starters', price: 160, emoji: '🧅', preparationTime: 8,  isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Beer-battered crispy onion rings served with smoky chipotle dipping sauce.', image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=600&q=80' },
      { name: 'Chocolate Milkshake',        category: 'drinks',   price: 180, emoji: '🥤', preparationTime: 5,  isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Thick creamy milkshake with dark chocolate ice cream and whipped cream.', image: 'https://images.unsplash.com/photo-1625244724120-1fd1d34d00f6?w=600&q=80' },

      // ── CONTINENTAL ─────────────────────────────────────────────────────────
      { name: 'Caesar Salad',               category: 'starters', price: 280, emoji: '🥗', preparationTime: 10, isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Crisp romaine with house Caesar dressing, Parmesan shavings and croutons.', image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&q=80' },
      { name: 'Grilled Chicken Steak',      category: 'mains',    price: 520, emoji: '🥩', preparationTime: 25, isPopular: true,  tags: [],              isAvailable: true, description: 'Herb-marinated grilled chicken breast with roasted vegetables and red wine jus.', image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&q=80' },
      { name: 'Fish & Chips',               category: 'mains',    price: 440, emoji: '🐟', preparationTime: 20, isPopular: true,  tags: [],              isAvailable: true, description: 'Beer-battered fish fillet with hand-cut fries, tartar sauce and lemon.', image: 'https://images.unsplash.com/photo-1579208570378-8c970854bc23?w=600&q=80' },
      { name: 'BBQ Spare Ribs',             category: 'mains',    price: 620, emoji: '🍖', preparationTime: 35, isPopular: true,  tags: [],              isAvailable: true, description: 'Slow-cooked pork ribs glazed with smoky BBQ sauce. Fall-off-the-bone tender.', image: 'https://images.unsplash.com/photo-1529193591184-b1d58069ecdd?w=600&q=80' },
      { name: 'Veg Lasagne',                category: 'mains',    price: 360, emoji: '🍝', preparationTime: 25, isPopular: false, tags: ['vegetarian'], isAvailable: true, description: 'Layers of pasta, ricotta, roasted vegetables and béchamel sauce, baked golden.', image: 'https://images.unsplash.com/photo-1574894709920-11b28e7367e3?w=600&q=80' },
      { name: 'Chocolate Fondant',          category: 'desserts', price: 280, emoji: '🍫', preparationTime: 15, isPopular: true,  tags: ['vegetarian'], isAvailable: true, description: 'Warm dark chocolate cake with a molten centre. Served with vanilla bean ice cream.', image: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=600&q=80' },
    ];
    const created = await MenuItem.insertMany(items);
    res.json({ success: true, message: `Seeded ${created.length} menu items across 9 categories` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
