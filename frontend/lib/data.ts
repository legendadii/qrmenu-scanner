import { RestaurantData } from './types';

export const DEMO_DATA: RestaurantData = {
  name:              "Spice Garden",
  primary_color:     "#E63946",
  chef_pick:         "Today's special: Fresh Mutton Biryani — limited 20 portions only!",
  wait_time_mins:    null,
  google_review_url: "https://maps.google.com",
  loyalty_threshold: 5,
  loyalty_reward:    "Free Starter on your 5th visit!",

  // Special offers — set is_active: true to show, false to hide
  special_offers: [
    {
      id:        1,
      label:     "OFFER",
      title:     "Free Gulab Jamun on orders above ₹500",
      subtitle:  "Valid today only · Auto-applied at checkout",
      color:     "#D4A017",
      is_active: true,
    },
    {
      id:        2,
      label:     "NEW",
      title:     "Try our new Peshwari Naan — just ₹60",
      subtitle:  "New on the menu this week",
      color:     "#22C55E",
      is_active: false,
    },
  ],

  categories: [
    {
      id: 1, name: "Starters",
      items: [
        { id:1, name:"Paneer Tikka",    price:220, is_veg:true,  is_jain:true,  is_halal:true,  prep_time_mins:15, is_available:true,  is_bestseller:true,  orders_today:18, description:"Marinated cottage cheese grilled in tandoor",            image_url:"/images/paneer-tikka.png",  variants:{ spice:[{name:"Mild"},{name:"Medium"},{name:"Extra Spicy"}], addons:[{name:"Extra Mint Chutney",price:20}] } },
        { id:2, name:"Chicken 65",      price:260, is_veg:false, is_jain:false, is_halal:true,  prep_time_mins:12, is_available:true,  is_bestseller:false, orders_today:11, description:"Crispy spiced chicken, South Indian style",              image_url:"/images/chicken-65.png",    variants:{ spice:[{name:"Medium"},{name:"Extra Spicy"}] } },
        { id:3, name:"Veg Spring Rolls",price:160, is_veg:true,  is_jain:true,  is_halal:true,  prep_time_mins:10, is_available:false, is_bestseller:false, orders_today:0,  description:"Crispy rolls with mixed vegetable filling",             image_url:"/images/spring-rolls.png",  variants:null },
        { id:4, name:"Seekh Kebab",     price:280, is_veg:false, is_jain:false, is_halal:true,  prep_time_mins:18, is_available:true,  is_bestseller:true,  orders_today:9,  description:"Minced mutton with spices on skewer",                   image_url:"/images/seekh-kebab.png",   variants:{ portions:[{name:"4 pcs",price:280},{name:"8 pcs",price:520}] } },
      ],
    },
    {
      id: 2, name: "Main Course",
      items: [
        { id:5,  name:"Dal Makhani",    price:200, is_veg:true,  is_jain:false, is_halal:true,  prep_time_mins:8,  is_available:true,  is_bestseller:true,  orders_today:22, description:"Slow-cooked black lentils in butter and cream",          image_url:"/images/dal-makhani.png",   variants:{ portions:[{name:"Half",price:140},{name:"Full",price:200}] } },
        { id:6,  name:"Butter Chicken", price:320, is_veg:false, is_jain:false, is_halal:true,  prep_time_mins:10, is_available:true,  is_bestseller:false, orders_today:15, description:"Tender chicken in rich tomato-cream gravy",             image_url:"/images/butter-chicken.png", variants:{ spice:[{name:"Mild"},{name:"Medium"},{name:"Spicy"}], portions:[{name:"Half",price:220},{name:"Full",price:320}], addons:[{name:"Extra Gravy",price:30}] } },
        { id:7,  name:"Palak Paneer",   price:240, is_veg:true,  is_jain:false, is_halal:true,  prep_time_mins:10, is_available:true,  is_bestseller:false, orders_today:8,  description:"Cottage cheese in spiced spinach gravy",               image_url:"/images/palak-paneer.png",  variants:{ portions:[{name:"Half",price:160},{name:"Full",price:240}] } },
        { id:8,  name:"Chicken Biryani",price:300, is_veg:false, is_jain:false, is_halal:true,  prep_time_mins:25, is_available:true,  is_bestseller:false, orders_today:19, description:"Hyderabadi-style dum biryani, slow cooked",             image_url:"/images/chicken-biryani.png",variants:{ portions:[{name:"Half",price:200},{name:"Full",price:300}], addons:[{name:"Extra Raita",price:30}] } },
        { id:9,  name:"Veg Biryani",    price:220, is_veg:true,  is_jain:true,  is_halal:true,  prep_time_mins:20, is_available:true,  is_bestseller:false, orders_today:7,  description:"Fragrant basmati with seasonal vegetables",             image_url:"/images/veg-biryani.png",   variants:{ portions:[{name:"Half",price:150},{name:"Full",price:220}] } },
      ],
    },
    {
      id: 3, name: "Breads",
      items: [
        { id:10, name:"Butter Naan",    price:40,  is_veg:true,  is_jain:false, is_halal:true,  prep_time_mins:5,  is_available:true,  is_bestseller:false, orders_today:31, description:null, image_url:"/images/butter-naan.png",    variants:null },
        { id:11, name:"Garlic Naan",    price:50,  is_veg:true,  is_jain:false, is_halal:true,  prep_time_mins:5,  is_available:true,  is_bestseller:false, orders_today:24, description:null, image_url:"/images/garlic-naan.png",    variants:null },
        { id:12, name:"Laccha Paratha", price:45,  is_veg:true,  is_jain:true,  is_halal:true,  prep_time_mins:6,  is_available:true,  is_bestseller:false, orders_today:6,  description:null, image_url:"/images/laccha-paratha.png", variants:null },
        { id:13, name:"Tandoori Roti",  price:30,  is_veg:true,  is_jain:true,  is_halal:true,  prep_time_mins:4,  is_available:true,  is_bestseller:false, orders_today:14, description:null, image_url:"/images/tandoori-roti.png",  variants:null },
      ],
    },
    {
      id: 4, name: "Drinks",
      items: [
        { id:14, name:"Sweet Lassi",  price:80,  is_veg:true, is_jain:true, is_halal:true, prep_time_mins:3, is_available:true, is_bestseller:false, orders_today:12, description:"Chilled yogurt drink",          image_url:"/images/sweet-lassi.png",  variants:null },
        { id:15, name:"Mango Shake",  price:120, is_veg:true, is_jain:true, is_halal:true, prep_time_mins:4, is_available:true, is_bestseller:false, orders_today:9,  description:"Fresh mango blended with milk", image_url:"/images/mango-shake.png",  variants:null },
        { id:16, name:"Cold Coffee",  price:110, is_veg:true, is_jain:true, is_halal:true, prep_time_mins:4, is_available:true, is_bestseller:false, orders_today:7,  description:null,                            image_url:"/images/cold-coffee.png",  variants:null },
        { id:17, name:"Masala Chaas", price:60,  is_veg:true, is_jain:true, is_halal:true, prep_time_mins:2, is_available:true, is_bestseller:false, orders_today:4,  description:"Spiced buttermilk",            image_url:"/images/masala-chaas.png", variants:null },
      ],
    },
    {
      id: 5, name: "Desserts",
      items: [
        { id:18, name:"Gulab Jamun", price:90,  is_veg:true, is_jain:true, is_halal:true, prep_time_mins:3, is_available:true, is_bestseller:false, orders_today:16, description:"Soft milk-solid balls in sugar syrup",            image_url:"/images/gulab-jamun.png", variants:{ portions:[{name:"2 pcs",price:90},{name:"4 pcs",price:160}] } },
        { id:19, name:"Kulfi",       price:100, is_veg:true, is_jain:true, is_halal:true, prep_time_mins:2, is_available:true, is_bestseller:false, orders_today:5,  description:"Traditional Indian ice cream, malai and pista", image_url:"/images/kulfi.png",        variants:null },
      ],
    },
  ],
};

export const CATEGORY_EMOJI: Record<string, string> = {
  'Starters':    '🍢',
  'Main Course': '🍛',
  'Breads':      '🫓',
  'Drinks':      '🥤',
  'Desserts':    '🍮',
};
