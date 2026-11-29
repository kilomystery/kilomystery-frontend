import type { Kg, Tier } from '@/app/config/shopifyProducts';

export type ShopImage = { url: string; altText?: string | null };

export type ShowroomVariant = {
  id: string;
  tier: Tier;
  kg: Kg;
  title: string;
  description: string;
  price: number;
  currency: 'EUR';
  available: boolean;
  image?: ShopImage;
};
