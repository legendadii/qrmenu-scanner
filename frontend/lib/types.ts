export interface Variant {
  name: string;
  price?: number;
}

export interface Variants {
  portions?: Variant[];
  spice?: Variant[];
  addons?: Variant[];
}

export interface SpecialOffer {
  id:        number;
  label:     string;
  title:     string;
  subtitle?: string;
  color:     string;
  is_active: boolean;
}

export interface Review {
  id:          number;
  order_id:    number;
  whatsapp?:   string;
  rating:      number;       // 1-5
  comment?:    string;
  created_at:  string;
}

export interface MenuItem {
  id:             number;
  name:           string;
  price:          number;
  is_veg:         boolean;
  is_jain:        boolean;
  is_halal:       boolean;
  prep_time_mins: number | null;
  is_available:   boolean;
  is_bestseller:  boolean;
  orders_today:   number;
  description:    string | null;
  variants:       Variants | null;
  image_url?:     string | null;
}

export interface Category {
  id:    number;
  name:  string;
  items: MenuItem[];
}

export interface RestaurantData {
  name:               string;
  primary_color:      string;
  chef_pick:          string | null;
  wait_time_mins:     number | null;
  google_review_url:  string;
  google_place_id?:   string;   // for direct review deep link
  loyalty_threshold:  number;
  loyalty_reward:     string;
  special_offers:     SpecialOffer[];
  categories:         Category[];
}

export interface CartItem {
  item:              MenuItem;
  qty:               number;
  variantSelection?: {
    portion?:               Variant;
    spice?:                 Variant;
    addons?:                Variant[];
    special_instructions?:  string;
  };
  unitPrice: number;
}

export interface CartState {
  [key: string]: CartItem;
}

export type DietaryFilter = 'all' | 'veg' | 'jain' | 'halal';
export type OrderStatus    = 'pending' | 'confirmed' | 'preparing' | 'ready';
export type BottomTab      = 'menu' | 'cart' | 'orders' | 'account';

export interface CustomerContext {
  is_returning:      boolean;
  last_order_items?: string[];
  visit_count?:      number;
}
