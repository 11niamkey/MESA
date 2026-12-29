
export interface Ingredient {
  name: string;
}

export interface Review {
  id: string;
  author: string;
  rating: number;
  comment: string;
  date: string;
}

export interface OrderReview {
  id: string;
  orderId: string;
  customerId: string;
  customerName: string;
  chefId: string;
  dishIds: string[];
  ratingDishes: number;
  ratingService: number;
  ratingPackaging: number;
  ratingOverall: number;
  comment: string;
  createdAt: string;
  isHidden?: boolean;
}

export interface CultureStory {
  id: string;
  title: string;
  country: string;
  flag: string;
  image: string;
  content: string;
  funFact: string;
}

export interface Dish {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  chefId: string;
  tags: string[]; 
  calories?: number;
  dietary?: ('Vegetarian' | 'Vegan' | 'Gluten Free' | 'Lactose Free')[];
  ingredients?: string[];
  preparation?: string;
  allergens?: string[];
  isAvailableSoon?: boolean;
  isSoldOutToday?: boolean;
}

export type Continent = 'Europa' | 'Asia' | 'Africa' | 'Americhe' | 'Oceania';

export interface ChefDocument {
  id: string;
  type: 'id_card' | 'haccp_certificate' | 'scia_iad' | 'kitchen_hygiene' | 'other';
  title: string;
  fileName: string;
  fileData?: string; // base64 or preview url
  fileSize?: string;
  uploadedAt: string;
  isVerified?: boolean;
}

export interface ChefApplication {
  id: string;
  userId?: string;
  fullName: string;
  brandName: string;
  email: string;
  phone: string;
  nationality: string;
  countryName: string;
  continent: Continent;
  location: string;
  bio: string;
  specialties: string[];
  avatarUrl: string;
  kitchenPhotos: string[];
  documents: ChefDocument[];
  vatNumber?: string;
  sciaIadProtocol?: string;
  foodSafetyAccepted?: boolean;
  proposedDishName: string;
  proposedDishDesc: string;
  proposedDishPrice: number;
  proposedDishImage?: string;
  proposedDishAllergens?: string[];
  availableDays?: number[]; // [0 = Dom, 1 = Lun, 2 = Mar, 3 = Mer, 4 = Gio, 5 = Ven, 6 = Sab]
  availabilitySlots?: string[]; // e.g. ["12:00 - 15:00", "19:00 - 22:00"]
  status: 'pending' | 'approved' | 'rejected' | 'needs_info';
  adminNotes?: string;
  submittedAt: string;
  reviewedAt?: string;
}

export interface Chef {
  id: string;
  name: string;
  nationality: string; 
  countryName?: string;
  continent: Continent;
  bio: string;
  fullBio?: string;
  avatar: string;
  rating: number;
  location: string;
  distance: number; 
  specialties: string[];
  availability: string[]; 
  availableDays: number[]; 
  reviews: Review[];
  dishes: Dish[];
  phone?: string;
  email?: string;
  notificationEmail?: string;
  password?: string;
  verificationStatus?: 'pending' | 'approved' | 'rejected';
  isPaused?: boolean;
  /** Se true, l'Admin ha attivato manualmente questo cuoco del catalogo rendendolo subito ordinabile */
  isLiveBookableOverride?: boolean;
  documents?: ChefDocument[];
  authUid?: string;
  userId?: string;
  stripeConnectAccountId?: string;
  stripeConnectEnabled?: boolean;
}

export type OrderStatus =
  | 'PENDING_CONFIRMATION'
  | 'CONFIRMED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'PLACED'
  | 'PREPARING'
  | 'READY'
  | 'DELIVERING'
  | 'COMPLETED';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_CONFIRMATION: 'In attesa di conferma',
  CONFIRMED: 'Confermato',
  REJECTED: 'Rifiutato',
  CANCELLED: 'Annullato',
  PLACED: 'Confermato',
  PREPARING: 'In Cucina',
  READY: 'Pronto',
  DELIVERING: 'In Consegna',
  COMPLETED: 'Completato'
};

export interface Message {
  id: string;
  sender: 'user' | 'chef';
  text: string;
  timestamp: Date;
}

export interface OrderTimelineEntry {
  id: string;
  status: OrderStatus;
  title: string;
  description?: string;
  timestamp: Date;
}

export type PaymentMethod = 'stripe' | 'direct';

export type PaymentStatus = 'paid' | 'unpaid_direct' | 'pending_online' | 'cancelled' | 'failed';

export interface PaymentSettings {
  stripeEnabled: boolean;
  stripeMode: 'test' | 'live';
  directPaymentEnabled: boolean;
  platformCommissionPct: number;
  stripeConnectEnabled: boolean;
  updatedAt?: string;
}

export type UserPlan = 'free' | 'club';

export type SubscriptionStatus = 'active' | 'inactive' | 'trial';

export type ClubBillingInterval = 'monthly' | 'annual';

export interface PlanHistoryEntry {
  id: string;
  action: 'activated_club' | 'switched_interval' | 'deactivated_club' | 'trial_started';
  plan: UserPlan;
  billingInterval?: ClubBillingInterval;
  source: 'chef_test' | 'stripe' | 'admin';
  timestamp: string;
  note?: string;
}

export interface ClubSettings {
  limitsEnabled: boolean;
  trialMaxDishesSold: number;
  trialDurationDays: number;
  trialCommissionPct: number;
  clubCommissionPct: number;
  monthlyPriceEur: number;
  annualPriceEur: number;
  testActivationEnabled: boolean;
  stripeMonthlyPriceId?: string;
  stripeAnnualPriceId?: string;
  updatedAt?: string;
  // Compatibilità retroattiva campi precedenti
  freeMonthlyLimit?: number;
}

export interface Order {
  id: string;
  userId?: string;
  customerId?: string;
  authUid?: string;
  customerName?: string;
  customerEmail?: string;
  deliveryAddress?: string;
  items: CartItem[];
  total: number;
  status: OrderStatus;
  timestamp: Date;
  chefId: string;
  chefAuthUid?: string;
  chefEmail?: string;
  chefName: string;
  deliveryMode: 'delivery' | 'pickup';
  estimatedTime: string;
  hasReview?: boolean;
  reviewRating?: number;
  isReviewed?: boolean;
  messages?: Message[];
  timeline?: OrderTimelineEntry[];
  notificationChannel?: 'app' | 'whatsapp';
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  stripeSessionId?: string;
  stripePaymentIntentId?: string;
  paidAt?: string;
  platformFeePct?: number;
  platformFeeCents?: number;
  chefNetCents?: number;
}

export interface CartItem extends Dish {
  quantity: number;
  scheduledDate: string; 
  scheduledTime: string; 
  deliveryMode: 'delivery' | 'pickup';
  preferences: {
    spiceLevel: number; 
    saltLevel: 'Low' | 'Normal' | 'High';
    notes: string;
  };
}

export interface Activity {
  id: string;
  user: string;
  action: string;
  item: string;
  time: string;
}

export enum ViewState {
  LANDING = 'LANDING',
  HOME = 'HOME',
  CHEFS = 'CHEFS',
  CULTURE = 'CULTURE',
  EXPERIENCES = 'EXPERIENCES',
  CHEF_PROFILE = 'CHEF_PROFILE',
  FAVORITES = 'FAVORITES',
  ABOUT = 'ABOUT',
  SAFETY = 'SAFETY',
  TERMS = 'TERMS',
  PRIVACY = 'PRIVACY',
  HELP = 'HELP',
  BECOME_CHEF = 'BECOME_CHEF',
  ORDERS = 'ORDERS',
  ADMIN_DASHBOARD = 'ADMIN_DASHBOARD',
  MESSAGES = 'MESSAGES',
  PUBLIC_STOREFRONT = 'PUBLIC_STOREFRONT',
  HERITAGE_JOURNEY = 'HERITAGE_JOURNEY',
  HERITAGE = 'HERITAGE',
  PROFILE = 'PROFILE'
}

export interface UserAddress {
  id: string;
  street: string;
  city: string;
  zip: string;
  isVerified: boolean;
}

export interface AppUser {
  id: string;
  name: string;
  lastName: string;
  email: string;
  notificationEmail?: string;
  phone?: string;
  brandName?: string;
  avatarUrl?: string;
  role: 'client' | 'chef' | 'admin';
  addresses: UserAddress[];
  createdAt: string;
  password?: string;
  favoriteDishIds?: string[];
  authUid?: string;
  isVerifiedChef?: boolean;
  commissionRate?: number;
  plan?: UserPlan;
  subscriptionStatus?: SubscriptionStatus;
  subscriptionStartedAt?: string;
  subscriptionEndDate?: string;
  planUpdatedAt?: string;
  billingInterval?: ClubBillingInterval;
  trialStartedAt?: string;
  trialMaxDishesSold?: number;
  planHistory?: PlanHistoryEntry[];
  freeMonthlyLimit?: number;
  monthlyRequestsCount?: number;
  monthlyRequestsPeriod?: string;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  legalConsents?: {
    privacyAccepted: boolean;
    termsLiabilityAccepted: boolean;
    chefIndependentAccepted?: boolean;
    acceptedAt: string;
    policyVersion: string;
  };
}


export interface HeritageStoryResponse {
  story: string;
  sensoryDetails: string;
  ritual: string;
  pairing: string;
}

export interface FilterState {
  search: string;
  maxPrice: number;
  dietary: string[];
  categories: string[];
  countries: string[];
  excludeAllergens?: string[];
  onlyAvailableNow?: boolean;
}
