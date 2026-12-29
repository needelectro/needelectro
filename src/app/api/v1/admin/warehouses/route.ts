import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAdminAuth } from '@/lib/apiAuth';
import { ensureDefaultWarehouses } from '@/lib/purchases/purchaseEngine';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const auth = requireAdminAuth(req, 'inventory:read');
    if (!auth.authorized) return auth.response!;

    const warehouses = await ensureDefaultWarehouses(prisma);
    const stocks = await prisma.warehouseStock.findMany({
      include: {
        product: { select: { id: true, name: true, sku: true, stock: true } },
      },
    });

    const stocksByWarehouse: Record<string, Array<{ productId: string; quantity: number; sku: string; name: string }>> = {};
    for (const s of stocks) {
      if (!stocksByWarehouse[s.warehouseId]) stocksByWarehouse[s.warehouseId] = [];
      stocksByWarehouse[s.warehouseId].push({
        productId: s.productId,
        quantity: s.quantity,
        sku: s.product.sku,
        name: s.product.name,
      });
    }

    return NextResponse.json({
      success: true,
      warehouses: warehouses.map((w: any) => ({
        ...w,
        totalUnits: (stocksByWarehouse[w.id] || []).reduce((sum, x) => sum + x.quantity, 0),
        trackedSkus: (stocksByWarehouse[w.id] || []).length,
      })),
      stocksByWarehouse,
    });
  } catch (error: any) {
    console.error('List warehouses error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load warehouses.' },
      { status: 500 }
    );
  }
}
