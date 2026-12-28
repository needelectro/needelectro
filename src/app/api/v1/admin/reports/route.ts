import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const [orders, bookings, products, categories, orderItems, rawTechnicians] = await Promise.all([
      prisma.order.findMany({
        select: {
          id: true,
          orderNumber: true,
          subtotal: true,
          totalAmount: true,
          paymentStatus: true,
          paymentMethod: true,
          status: true,
          createdAt: true,
        },
      }),
      prisma.booking.findMany({
        select: {
          id: true,
          bookingNumber: true,
          totalAmount: true,
          paymentStatus: true,
          status: true,
          createdAt: true,
        },
      }),
      prisma.product.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          stock: true,
          price: true,
          discountPrice: true,
          categoryId: true,
        },
      }),
      prisma.productCategory.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        select: { id: true, name: true, slug: true, sortOrder: true },
      }),
      prisma.orderItem.findMany({
        select: {
          quantity: true,
          totalPrice: true,
          product: { select: { categoryId: true } },
          order: { select: { status: true } },
        },
      }),
      prisma.technicianProfile.findMany({
        include: {
          user: { select: { name: true } },
        },
      }),
    ]);

    const technicians = rawTechnicians.map((t: any) => ({
      id: t.id,
      fullName: t.user?.name || "Technician",
      rating: t.ratingOverall || 5.0,
      totalJobsCompleted: t.totalCompletedJobs || 0,
      walletBalance: t.walletBalance || 0,
    }));

    // Build standardized 24-category analytics breakdown
    const categoryAnalytics = categories.map((cat) => {
      const catProducts = products.filter((p) => p.categoryId === cat.id);
      const totalStock = catProducts.reduce((sum, p) => sum + Math.max(0, p.stock), 0);
      const lowStockCount = catProducts.filter((p) => p.stock > 0 && p.stock <= 5).length;
      const outOfStockCount = catProducts.filter((p) => p.stock <= 0).length;
      const stockValuation = catProducts.reduce(
        (sum, p) => sum + (p.discountPrice ?? p.price) * Math.max(0, p.stock),
        0
      );

      const catSales = orderItems.filter(
        (oi) =>
          oi.product?.categoryId === cat.id &&
          oi.order?.status !== "CANCELLED" &&
          oi.order?.status !== "REFUNDED"
      );
      const unitsSold = catSales.reduce((sum, oi) => sum + (oi.quantity || 0), 0);
      const revenue = catSales.reduce((sum, oi) => sum + (oi.totalPrice || 0), 0);

      return {
        id: cat.id,
        sortOrder: cat.sortOrder,
        name: cat.name,
        slug: cat.slug,
        productCount: catProducts.length,
        totalStock,
        lowStockCount,
        outOfStockCount,
        stockValuation,
        unitsSold,
        revenue,
      };
    });

    const totalProductRevenue = orders
      .filter((o: any) => o.paymentStatus === "PAID")
      .reduce((sum: number, o: any) => sum + (o.totalAmount || 0), 0);

    const totalServiceRevenue = bookings
      .filter((b: any) => b.paymentStatus === "PAID")
      .reduce((sum: number, b: any) => sum + (b.totalAmount || 0), 0);

    return NextResponse.json({
      success: true,
      summary: {
        totalRevenue: totalProductRevenue + totalServiceRevenue,
        productRevenue: totalProductRevenue,
        serviceRevenue: totalServiceRevenue,
        totalOrders: orders.length,
        totalBookings: bookings.length,
        totalProducts: products.length,
        totalCategories: categories.length,
        totalTechnicians: technicians.length,
      },
      categoryAnalytics,
      orders,
      bookings,
      technicians,
    });
  } catch (error: any) {
    console.error("Failed to fetch reports:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
