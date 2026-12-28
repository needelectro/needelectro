import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { requireAdminAuth, recordAuditLog } from '@/lib/apiAuth';

// Cached categories and brands to avoid redundant DB roundtrips
let cachedCategories: { data: any[]; timestamp: number } | null = null;
let cachedBrands: { data: any[]; timestamp: number } | null = null;
const CACHE_TTL_MS = 60 * 1000; // 1 minute

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const categorySlug = searchParams.get('category');
    const brandSlug = searchParams.get('brand');
    const search = searchParams.get('search');
    const featured = searchParams.get('featured') === 'true';
    const condition = searchParams.get('condition'); // NEW or REFURBISHED
    const includeAll = searchParams.get('includeAll') === 'true';
    const sellerId = searchParams.get('sellerId');
    const pageParam = parseInt(searchParams.get('page') || '1', 10);
    const limitParam = searchParams.get('limit');
    
    // Support limit=all or numerical limit
    const page = Math.max(1, isNaN(pageParam) ? 1 : pageParam);
    const take = limitParam === 'all' ? undefined : Math.min(100, Math.max(1, parseInt(limitParam || '50', 10)));
    const skip = take !== undefined ? (page - 1) * take : undefined;

    const whereClause: any = {};
    if (!includeAll) {
      whereClause.isActive = true;
      whereClause.approvalStatus = 'APPROVED';
    }
    if (sellerId) {
      whereClause.sellerId = sellerId;
    }

    if (categorySlug && categorySlug !== 'all') {
      whereClause.category = { slug: categorySlug };
    }

    if (brandSlug && brandSlug !== 'all') {
      whereClause.brand = { slug: brandSlug };
    }

    if (featured) {
      whereClause.isFeatured = true;
    }

    if (condition && condition !== 'all') {
      whereClause.condition = condition;
    }

    if (search) {
      whereClause.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { shortDescription: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
      ];
    }

    const now = Date.now();
    const needCategories = !cachedCategories || now - cachedCategories.timestamp > CACHE_TTL_MS;
    const needBrands = !cachedBrands || now - cachedBrands.timestamp > CACHE_TTL_MS;

    const [products, totalCount, freshCategories, freshBrands] = await Promise.all([
      prisma.product.findMany({
        where: whereClause,
        select: {
          id: true,
          name: true,
          slug: true,
          sku: true,
          shortDescription: true,
          price: true,
          discountPrice: true,
          stock: true,
          condition: true,
          warrantyPeriodMonths: true,
          images: true,
          isFeatured: true,
          isActive: true,
          createdAt: true,
          category: { select: { id: true, name: true, slug: true } },
          brand: { select: { id: true, name: true, slug: true } },
          sellerId: true,
          approvalStatus: true,
          seller: { select: { id: true, businessName: true, slug: true } },
        },
        orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
        take,
        skip,
      }),
      prisma.product.count({ where: whereClause }),
      needCategories
        ? prisma.productCategory.findMany({
            where: { isActive: true },
            orderBy: { sortOrder: 'asc' },
            select: { id: true, name: true, slug: true, imageUrl: true },
          })
        : Promise.resolve(null),
      needBrands
        ? prisma.brand.findMany({
            orderBy: { name: 'asc' },
            select: { id: true, name: true, slug: true, logoUrl: true },
          })
        : Promise.resolve(null),
    ]);

    if (freshCategories) {
      cachedCategories = { data: freshCategories, timestamp: now };
    }
    if (freshBrands) {
      cachedBrands = { data: freshBrands, timestamp: now };
    }

    const formattedProducts = products.map((p: any) => ({
      ...p,
      images: p.images ? p.images.split(',') : [],
    }));

    const response = NextResponse.json({
      success: true,
      products: formattedProducts,
      categories: cachedCategories?.data || [],
      brands: cachedBrands?.data || [],
      pagination: {
        total: totalCount,
        page,
        limit: take || totalCount,
        totalPages: take ? Math.ceil(totalCount / take) : 1,
      },
    });

    // Public caching at edge & browser
    response.headers.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    return response;
  } catch (error) {
    console.error('Fetch products error:', error);
    return NextResponse.json({ error: 'Failed to fetch products' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = requireAdminAuth(req, 'products:write');
    if (!auth.authorized) return auth.response!;

    const body = await req.json();
    const {
      name,
      categorySlug,
      brandName,
      price,
      salePrice,
      sku,
      stockQuantity = 0,
      warrantyMonths = 0,
      shortDescription = '',
      condition = 'NEW',
      sellerId = null,
      approvalStatus = 'APPROVED',
    } = body;

    if (!name || !price) {
      return NextResponse.json({ error: 'Name and price are required' }, { status: 400 });
    }

    // Slug generator
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '') + '-' + Math.random().toString(36).substring(2, 6);

    // Resolve official category (mandatory valid category)
    if (!categorySlug) {
      return NextResponse.json({ error: 'A valid official product category is required.' }, { status: 400 });
    }
    const category = await prisma.productCategory.findFirst({
      where: { slug: categorySlug, isActive: true },
    });
    if (!category) {
      return NextResponse.json(
        { error: `Invalid product category '${categorySlug}'. Please select one of the 24 official NEED ELECTRO categories.` },
        { status: 400 }
      );
    }

    // Find or create brand
    let brand = await prisma.brand.findFirst({
      where: brandName ? { name: brandName } : undefined,
    });
    if (!brand) {
      brand = await prisma.brand.findFirst();
    }
    if (!brand) {
      brand = await prisma.brand.create({
        data: { name: brandName || 'Generic', slug: (brandName || 'generic').toLowerCase() },
      });
    }

    const product = await prisma.product.create({
      data: {
        name,
        slug,
        categoryId: category.id,
        brandId: brand.id,
        price: Number(price),
        discountPrice: salePrice ? Number(salePrice) : null,
        sku: sku || `NE-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
        stock: Number(stockQuantity || 10),
        warrantyPeriodMonths: Number(warrantyMonths || 12),
        shortDescription,
        description: shortDescription,
        condition,
        images: '/logo.png',
        isActive: true,
        sellerId: sellerId || null,
        approvalStatus: approvalStatus || 'APPROVED',
      },
    });

    return NextResponse.json({ success: true, product });
  } catch (error: any) {
    console.error('Create product error:', error);
    return NextResponse.json({ error: error.message || 'Failed to create product' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = requireAdminAuth(req, 'products:write');
    if (!auth.authorized) return auth.response!;

    const body = await req.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json({ error: 'Product ID is required' }, { status: 400 });
    }

    const currentProduct = await prisma.product.findUnique({ where: { id } });
    if (!currentProduct) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    const dataToUpdate: any = {};
    if (updates.name !== undefined) dataToUpdate.name = updates.name;
    if (updates.price !== undefined) dataToUpdate.price = Number(updates.price);
    if (updates.discountPrice !== undefined) {
      dataToUpdate.discountPrice = updates.discountPrice ? Number(updates.discountPrice) : null;
    }
    if (updates.stock !== undefined) dataToUpdate.stock = Number(updates.stock);
    if (updates.sku !== undefined) dataToUpdate.sku = updates.sku;
    if (updates.condition !== undefined) dataToUpdate.condition = updates.condition;
    if (updates.warrantyPeriodMonths !== undefined) {
      dataToUpdate.warrantyPeriodMonths = Number(updates.warrantyPeriodMonths);
    }
    if (updates.shortDescription !== undefined) dataToUpdate.shortDescription = updates.shortDescription;
    if (updates.description !== undefined) dataToUpdate.description = updates.description;
    if (updates.images !== undefined) dataToUpdate.images = Array.isArray(updates.images) ? updates.images.join(',') : updates.images;
    if (updates.isFeatured !== undefined) dataToUpdate.isFeatured = Boolean(updates.isFeatured);
    if (updates.isActive !== undefined) dataToUpdate.isActive = Boolean(updates.isActive);
    if (updates.categoryId !== undefined) {
      const catCheck = await prisma.productCategory.findFirst({ where: { id: updates.categoryId, isActive: true } });
      if (!catCheck) {
        return NextResponse.json({ error: 'Invalid categoryId. Select an official product category.' }, { status: 400 });
      }
      dataToUpdate.categoryId = catCheck.id;
    } else if (updates.categorySlug !== undefined && updates.categorySlug) {
      const catBySlug = await prisma.productCategory.findFirst({ where: { slug: updates.categorySlug, isActive: true } });
      if (!catBySlug) {
        return NextResponse.json({ error: `Invalid categorySlug '${updates.categorySlug}'.` }, { status: 400 });
      }
      dataToUpdate.categoryId = catBySlug.id;
    }
    if (updates.brandId !== undefined) dataToUpdate.brandId = updates.brandId;
    if (updates.sellerId !== undefined) dataToUpdate.sellerId = updates.sellerId || null;
    if (updates.approvalStatus !== undefined) dataToUpdate.approvalStatus = updates.approvalStatus;
    if (updates.specifications !== undefined) {
      dataToUpdate.specifications = typeof updates.specifications === 'string'
        ? updates.specifications
        : JSON.stringify(updates.specifications);
    }

    const updated = await prisma.product.update({
      where: { id },
      data: dataToUpdate,
      include: {
        category: true,
        brand: true,
        seller: true,
      },
    });

    // Record audit log
    try {
      await recordAuditLog({
        userId: auth.session?.id,
        userRole: auth.session?.role,
        action: 'UPDATE_PRODUCT',
        entity: 'Product',
        entityId: id,
        previousData: { price: currentProduct.price, stock: currentProduct.stock, isActive: currentProduct.isActive, approvalStatus: currentProduct.approvalStatus },
        newData: dataToUpdate,
      });
    } catch (auditErr) {
      console.warn('Audit log write error:', auditErr);
    }

    return NextResponse.json({ success: true, product: updated });
  } catch (error: any) {
    console.error('Update product error:', error);
    return NextResponse.json({ error: error.message || 'Failed to update product' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = requireAdminAuth(req, 'products:write');
    if (!auth.authorized) return auth.response!;

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const permanent = searchParams.get('permanent') === 'true';

    if (!id) {
      return NextResponse.json({ error: 'Product ID is required' }, { status: 400 });
    }

    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        orderItems: { take: 1 },
        emiAccounts: { take: 1 },
      },
    });

    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    const hasOrderHistory = product.orderItems.length > 0 || product.emiAccounts.length > 0;

    // Safety rule: never permanently delete products with order history
    if (hasOrderHistory || !permanent) {
      const archived = await prisma.product.update({
        where: { id },
        data: { isActive: false },
      });

      await prisma.auditLog.create({
        data: {
          action: 'ARCHIVE_PRODUCT',
          entity: 'Product',
          entityId: id,
          newData: JSON.stringify({
            status: 'ARCHIVED',
            reason: hasOrderHistory
              ? 'Archived due to historical sales/financial records protection'
              : 'Archived by administrator',
          }),
        },
      });

      return NextResponse.json({
        success: true,
        archived: true,
        message: hasOrderHistory
          ? 'Product has historical sales records. It has been safely archived instead of permanently deleted.'
          : 'Product archived successfully.',
      });
    }

    // Permanent delete if no financial history and explicitly requested
    await prisma.product.delete({ where: { id } });

    await prisma.auditLog.create({
      data: {
        action: 'DELETE_PRODUCT_PERMANENT',
        entity: 'Product',
        entityId: id,
        previousData: JSON.stringify({ name: product.name, sku: product.sku }),
      },
    });

    return NextResponse.json({ success: true, permanent: true, message: 'Product permanently removed.' });
  } catch (error: any) {
    console.error('Delete product error:', error);
    return NextResponse.json({ error: error.message || 'Failed to delete product' }, { status: 500 });
  }
}


