export interface Profile {
  id: string;
  user_id: string;
  full_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  city: string | null;
  is_online: boolean;
  is_verified: boolean;
  seller_status?: string;
  last_seen: string;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  seller_id: string;
  name: string;
  description: string | null;
  price: number;
  original_price: number | null;
  discount_percentage: number | null;
  category: string | null;
  city: string;
  avenue: string | null;
  address: string | null;
  phone: string;
  images: string[];
  is_active: boolean;
  is_approved: boolean;
  is_featured: boolean;
  views_count: number;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
  updated_at: string;
  profiles?: Profile;
}

export interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  product_id: string | null;
  content: string;
  is_read: boolean;
  created_at: string;
}

export interface Call {
  id: string;
  caller_id: string;
  receiver_id: string;
  status: 'pending' | 'accepted' | 'rejected' | 'ended' | 'missed';
  call_type: 'voice' | 'video' | null;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
}

export interface Favorite {
  id: string;
  user_id: string;
  product_id: string;
  created_at: string;
}

export interface CallSignaling {
  id: string;
  call_id: string;
  sender_id: string;
  type: 'offer' | 'answer' | 'ice-candidate' | 'call-ended';
  payload: unknown;
  created_at: string;
}

export interface Transaction {
  id: string;
  buyer_id: string;
  seller_id: string;
  product_id: string;
  amount: number;
  status: 'pending' | 'paid' | 'delivered' | 'completed' | 'cancelled' | 'disputed';
  payment_method: string | null;
  escrow_status: 'waiting' | 'held' | 'released' | 'refunded';
  dispute_reason?: string | null;
  payment_proof_url?: string | null;
  payment_reference?: string | null;
  payment_network?: string | null;
  payment_submitted_at?: string | null;
  payment_confirmed_at?: string | null;
  payment_rejection_reason?: string | null;
  deposit_id?: string | null;
  platform_fee?: number;
  seller_amount?: number | null;
  created_at: string;
  updated_at: string;
}

export interface SellerWallet {
  user_id: string;
  available_balance: number;
  total_earned: number;
  total_withdrawn: number;
  updated_at: string;
}

export interface Withdrawal {
  id: string;
  user_id: string;
  payout_id: string;
  amount: number;
  phone: string;
  correspondent: 'VODACOM_MPESA_COD' | 'AIRTEL_COD' | 'ORANGE_COD';
  status: 'pending' | 'processing' | 'completed' | 'failed';
  failure_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface PlatformNews {
  id: string;
  emoji: string | null;
  title: string;
  body: string;
  is_published: boolean;
  published_at: string;
  created_at: string;
}

export const CATEGORIES = [
  'Électronique',
  'Véhicules',
  'Immobilier',
  'Mode & Vêtements',
  'Maison & Jardin',
  'Sports & Loisirs',
  'Services',
  'Emploi',
  'Alimentation',
  'Autres',
] as const;

export const CITIES = [
  'Goma',
  'Bukavu',
  'Beni',
  'Butembo',
  'Uvira',
  'Kalemie',
  'Kindu',
] as const;
