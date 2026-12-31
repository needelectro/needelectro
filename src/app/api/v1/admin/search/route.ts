import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminAuth } from "@/lib/apiAuth";
import { hasPermission } from "@/lib/permissions";
import { ERP_MODULES_SEARCH_INDEX } from "@/lib/config/erpModulesIndex";

export async function GET(req: NextRequest) {
  try {
    const auth = requireAdminAuth(req);
    if (!auth.authorized) return auth.response!;
    const session = auth.session!;

    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim();

    if (!q || q.length < 2) {
      return NextResponse.json({ success: true, results: [] });
    }

    const qLower = q.toLowerCase();

    // Authorized ERP Module quick-jump results
    const moduleMatches = ERP_MODULES_SEARCH_INDEX.filter((item) => {
      if (item.permission && !hasPermission(session, item.permission)) return false;
      const inLabel = item.label.toLowerCase().includes(qLower);
      const inCategory = item.category.toLowerCase().includes(qLower);
      const inKeywords = (item.keywords || []).some((k) => k.toLowerCase().includes(qLower));
      return inLabel || inCategory || inKeywords;
    })
      .slice(0, 4)
      .map((item) => ({
        type: "Module",
        title: item.label,
        subtitle: `Open ${item.category} module`,
        link: item.href,
        badgeColor: "bg-[#EFF7FF] text-[#002B5B]",
      }));

    const [
      products,
      orders,
      customers,
      suppliers,
      purchases,
      technicians,
      bookings,
      digitalLeads,
      erpLeads,
      supportTickets,
      emiAccounts,
    ] = await Promise.all([
      // Products
      hasPermission(session, "products:read") || hasPermission(session, "inventory:read")
        ? prisma.product.findMany({
            where: {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { sku: { contains: q, mode: "insensitive" } },
                { barcode: { contains: q, mode: "insensitive" } },
              ],
            },
            take: 5,
            select: { id: true, name: true, sku: true, price: true, stock: true, isActive: true },
          })
        : Promise.resolve([]),

      // Orders / Invoices
      hasPermission(session, "orders:read")
        ? prisma.order.findMany({
            where: {
              OR: [
                { orderNumber: { contains: q, mode: "insensitive" } },
                { customer: { user: { name: { contains: q, mode: "insensitive" } } } },
                { customer: { user: { phone: { contains: q, mode: "insensitive" } } } },
              ],
            },
            take: 5,
            include: { customer: { include: { user: true } } },
          })
        : Promise.resolve([]),

      // Customers
      hasPermission(session, "customers:read")
        ? prisma.customerProfile.findMany({
            where: {
              OR: [
                { user: { name: { contains: q, mode: "insensitive" } } },
                { user: { phone: { contains: q, mode: "insensitive" } } },
                { user: { email: { contains: q, mode: "insensitive" } } },
              ],
            },
            take: 5,
            include: { user: true },
          })
        : Promise.resolve([]),

      // Suppliers
      hasPermission(session, "purchases:read")
        ? prisma.supplier
            .findMany({
              where: {
                OR: [
                  { name: { contains: q, mode: "insensitive" } },
                  { companyName: { contains: q, mode: "insensitive" } },
                  { phone: { contains: q, mode: "insensitive" } },
                  { code: { contains: q, mode: "insensitive" } },
                ],
              },
              take: 4,
              select: { id: true, code: true, name: true, phone: true, balanceDue: true },
            })
            .catch(() => [])
        : Promise.resolve([]),

      // Purchase Records
      hasPermission(session, "purchases:read")
        ? prisma.purchase
            .findMany({
              where: {
                OR: [
                  { purchaseNumber: { contains: q, mode: "insensitive" } },
                  { supplierInvoiceNo: { contains: q, mode: "insensitive" } },
                  { supplier: { name: { contains: q, mode: "insensitive" } } },
                ],
              },
              take: 4,
              include: { supplier: { select: { name: true } } },
            })
            .catch(() => [])
        : Promise.resolve([]),

      // Technicians
      hasPermission(session, "technicians:read")
        ? prisma.technicianProfile.findMany({
            where: {
              OR: [
                { user: { name: { contains: q, mode: "insensitive" } } },
                { user: { phone: { contains: q, mode: "insensitive" } } },
                { serviceAreas: { contains: q, mode: "insensitive" } },
                { skills: { contains: q, mode: "insensitive" } },
              ],
            },
            take: 4,
            include: { user: true },
          })
        : Promise.resolve([]),

      // Bookings / Service Jobs
      hasPermission(session, "jobs:read")
        ? prisma.booking.findMany({
            where: {
              OR: [
                { bookingNumber: { contains: q, mode: "insensitive" } },
                { problemDescription: { contains: q, mode: "insensitive" } },
              ],
            },
            take: 4,
            include: { service: true, customer: { include: { user: true } } },
          })
        : Promise.resolve([]),

      // Digital Solution Leads
      hasPermission(session, "leads:read")
        ? prisma.digitalSolutionLead.findMany({
            where: {
              OR: [
                { businessName: { contains: q, mode: "insensitive" } },
                { contactPerson: { contains: q, mode: "insensitive" } },
                { phone: { contains: q, mode: "insensitive" } },
              ],
            },
            take: 3,
            select: { id: true, businessName: true, contactPerson: true, phone: true, status: true },
          })
        : Promise.resolve([]),

      // ERP Leads
      hasPermission(session, "leads:read")
        ? prisma.erpLead.findMany({
            where: {
              OR: [
                { businessName: { contains: q, mode: "insensitive" } },
                { contactPerson: { contains: q, mode: "insensitive" } },
                { phone: { contains: q, mode: "insensitive" } },
              ],
            },
            take: 3,
            select: { id: true, businessName: true, contactPerson: true, phone: true, status: true },
          })
        : Promise.resolve([]),

      // Support Tickets
      hasPermission(session, "support:read")
        ? prisma.supportTicket.findMany({
            where: {
              OR: [
                { ticketNumber: { contains: q, mode: "insensitive" } },
                { subject: { contains: q, mode: "insensitive" } },
              ],
            },
            take: 3,
            select: { id: true, ticketNumber: true, subject: true, status: true, priority: true },
          })
        : Promise.resolve([]),

      // EMI Accounts
      hasPermission(session, "finance:emi")
        ? prisma.emiAccount.findMany({
            where: {
              accountNumber: { contains: q, mode: "insensitive" },
            },
            take: 3,
            include: { product: true },
          })
        : Promise.resolve([]),
    ]);

    const results = [
      ...moduleMatches,
      ...products.map((p: any) => ({
        type: "Product",
        title: p.name,
        subtitle: `SKU: ${p.sku} · ৳${p.price.toLocaleString()} · Stock: ${p.stock}${!p.isActive ? " (Archived)" : ""}`,
        link: `/admin/products?search=${encodeURIComponent(p.sku)}`,
        badgeColor: "bg-blue-100 text-blue-800",
      })),
      ...orders.map((o: any) => ({
        type: "Invoice / Order",
        title: `Order #${o.orderNumber}`,
        subtitle: `${o.customer?.user?.name || "Customer"} · ৳${o.totalAmount.toLocaleString()} · ${o.status}`,
        link: `/admin/orders?search=${encodeURIComponent(o.orderNumber)}`,
        badgeColor: "bg-purple-100 text-purple-800",
      })),
      ...customers.map((c: any) => ({
        type: "Customer",
        title: c.user?.name || "Customer Profile",
        subtitle: `${c.user?.phone || c.user?.email} · ${c.user?.status}`,
        link: `/admin/customers?search=${encodeURIComponent(c.user?.phone || c.user?.email || "")}`,
        badgeColor: "bg-emerald-100 text-emerald-800",
      })),
      ...suppliers.map((s: any) => ({
        type: "Supplier",
        title: s.name,
        subtitle: `${s.code} · ${s.phone} · Due: ৳${Math.round(s.balanceDue || 0).toLocaleString()}`,
        link: `/admin/purchases?tab=suppliers`,
        badgeColor: "bg-teal-100 text-teal-800",
      })),
      ...purchases.map((pu: any) => ({
        type: "Purchase",
        title: `PO #${pu.purchaseNumber}`,
        subtitle: `${pu.supplier?.name || "Supplier"} · ৳${Math.round(pu.totalAmount || 0).toLocaleString()} · ${pu.status}`,
        link: `/admin/purchases?tab=history`,
        badgeColor: "bg-cyan-100 text-cyan-800",
      })),
      ...technicians.map((t: any) => ({
        type: "Technician",
        title: t.user?.name || "Technician",
        subtitle: `${t.user?.phone || ""} · ${t.serviceAreas} · ★ ${(t.ratingOverall || 5.0).toFixed(1)}`,
        link: `/admin/technicians?search=${encodeURIComponent(t.user?.phone || t.user?.name || "")}`,
        badgeColor: "bg-amber-100 text-amber-800",
      })),
      ...bookings.map((b: any) => ({
        type: "Service Job",
        title: `Job #${b.bookingNumber}`,
        subtitle: `${b.service?.name} · ${b.status} · ৳${b.totalAmount.toLocaleString()}`,
        link: `/admin/jobs?search=${encodeURIComponent(b.bookingNumber)}`,
        badgeColor: "bg-sky-100 text-sky-800",
      })),
      ...digitalLeads.map((dl: any) => ({
        type: "Digital Lead",
        title: dl.businessName,
        subtitle: `${dl.contactPerson} (${dl.phone}) · ${dl.status}`,
        link: `/admin/digital-solutions?search=${encodeURIComponent(dl.phone)}`,
        badgeColor: "bg-indigo-100 text-indigo-800",
      })),
      ...erpLeads.map((el: any) => ({
        type: "ERP Lead",
        title: el.businessName,
        subtitle: `${el.contactPerson} (${el.phone}) · ${el.status}`,
        link: `/admin/erp-leads?search=${encodeURIComponent(el.phone)}`,
        badgeColor: "bg-violet-100 text-violet-800",
      })),
      ...supportTickets.map((st: any) => ({
        type: "Support Ticket",
        title: `Ticket #${st.ticketNumber}: ${st.subject}`,
        subtitle: `Priority: ${st.priority} · Status: ${st.status}`,
        link: `/admin/support?search=${encodeURIComponent(st.ticketNumber)}`,
        badgeColor: "bg-rose-100 text-rose-800",
      })),
      ...emiAccounts.map((ea: any) => ({
        type: "EMI Agreement",
        title: `EMI #${ea.accountNumber}`,
        subtitle: `${ea.product?.name} · Total: ৳${ea.totalPrice.toLocaleString()} · ${ea.status}`,
        link: `/admin/emi?search=${encodeURIComponent(ea.accountNumber)}`,
        badgeColor: "bg-orange-100 text-orange-800",
      })),
    ];

    return NextResponse.json({ success: true, results });
  } catch (error: any) {
    console.error("Global search error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
