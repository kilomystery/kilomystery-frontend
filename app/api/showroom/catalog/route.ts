import { NextResponse } from 'next/server';
import { getCartOffers, getShowroomCatalog } from '@/app/lib/showroom-catalog';

export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  try {
    const result = request && new URL(request.url).searchParams.has("offers") ? { offers: await getCartOffers() } : { variants: await getShowroomCatalog() };
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Catalog unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
