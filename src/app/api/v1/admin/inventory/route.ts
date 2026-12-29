import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAdminAuth, recordAuditLog } from '@/lib/apiAuth';
import { assertNoActiveSystemReset } from '@/lib/systemReset/lock';

export async function GET(req: NextRequest) {
  try {
    const auth = requireAdminAuth(req, 'inventory:read');
    if (!auth.authorized) return auth.response!;

    const { searchParams } = new URL(req.url);
    const filter = searchParams.get('filter'); // 'low', 'out', 'all'
    const search = searchParams.get('search') || '';
    const categorySlug = searchParams.get('category') || 'all';

    const whereClause: any = {};
    if (filter === 'low') {
      whereClause.stock = { gt: 0, lte: 5 };
    } else if (filter === 'out') {
      whereClause.stock = { lte: 0 };
    }

    if (categorySlug && categorySlug !== 'all') {
      whereClause.category = { slug: categorySlug };
    }

    if (search) {
      whereClause.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { barcode: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [products, movements, totalSkus, lowStockCount, outOfStockCount, categories, warehouses] = await Promise.all([
      prisma.product.findMany({
        where: whereClause,
        include: {
          category: true,
          brand: true,
          warehouseStocks: {
            include: { warehouse: { select: { id: true, code: true, name: true } } },
          },
        },
        orderBy: { stock: 'asc' },
      }),
      prisma.stockMovement.findMany({
        take: 40,
        orderBy: { createdAt: 'desc' },
        include: {
          product: { select: { name: true, sku: true } },
          warehouse: { select: { id: true, code: true, name: true } },
        },
      }),
      prisma.product.count(),
      prisma.product.count({ where: { stock: { gt: 0, lte: 5 } } }),
      prisma.product.count({ where: { stock: { lte: 0 } } }),
      prisma.productCategory.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
        select: { id: true, name: true, slug: true, sortOrder: true },
      }),
      prisma.warehouse.findMany({
        where: { isActive: true },
        orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
        select: { id: true, code: true, name: true, branchId: true, isDefault: true },
      }).catch(() => []),
    ]);

    const totalValuation = products.reduce((sum: number, p: any) => sum + (p.price * Math.max(0, p.stock)), 0);

    return NextResponse.json({
      success: true,
      products,
      movements,
      categories,
      warehouses,
      stats: {
        totalSkus,
        lowStockCount,
        outOfStockCount,
        totalValuation,
      },
    });
  } catch (error) {
    console.error('Inventory fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch inventory' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const resetBlock = await assertNoActiveSystemReset();
    if (resetBlock) return resetBlock;

    const auth = requireAdminAuth(req, 'inventory:adjust');
    if (!auth.authorized) return auth.response!;
    const session = auth.session!;

    const body = await req.json();
    const { productId, changeQty, reason, notes, branch, warehouse, targetBranch } = body;

    if (!productId || typeof changeQty !== 'number' || changeQty === 0) {
      return NextResponse.json({ error: 'Valid productId and change quantity required' }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx: any) => {
      const product = await tx.product.findUnique({ where: { id: productId } });
      if (!product) throw new Error('Product not found');

      const previousStock = product.stock;
      const newStock = Math.max(0, previousStock + changeQty);

      const updatedProduct = await tx.product.update({
        where: { id: productId },
        data: { stock: newStock },
      });

      const metaNotes = [
        warehouse ? `Warehouse: ${warehouse}` : null,
        branch ? `Branch: ${branch}` : null,
        targetBranch ? `Transfer To: ${targetBranch}` : null,
        notes?.trim() || 'Manual stock adjustment',
      ]
        .filter(Boolean)
        .join(' | ');

      const movement = await tx.stockMovement.create({
        data: {
          productId,
          changeQty,
          previousStock,
          newStock,
          reason: reason || 'ADJUSTMENT',
          actorId: session.id,
          actorName: session.name,
          notes: metaNotes,
        },
      });

      return { updatedProduct, movement };
    });

    await recordAuditLog({
      userId: session.id,
      userRole: session.role,
      action: `STOCK_${reason || 'ADJUSTMENT'}`,
      entity: 'Product',
      entityId: productId,
      previousData: { stock: result.movement.previousStock },
      newData: { stock: result.movement.newStock, changeQty, reason, branch, targetBranch },
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error: any) {
    console.error('Stock adjustment error:', error);
    return NextResponse.json({ error: error?.message || 'Failed to adjust stock' }, { status: 500 });
  }
}
