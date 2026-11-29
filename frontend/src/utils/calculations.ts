import { Credit, Ingredient, Order, Product, TimePeriod } from '../types';

export function formatCOP(value: number): string {
  const rounded = Math.round(value);
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  }).format(rounded);
}

export function formatCompactCOP(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${Math.round(abs / 1_000)}k`;
  }
  return formatCOP(value);
}

export function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

/** Zona horaria del negocio: evita que las ventas de la noche queden con fecha de mañana */
const BUSINESS_TIME_ZONE = 'America/Bogota';

export function getTodayISO(date: Date = new Date()): string {
  // 'en-CA' entrega el formato YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function getCurrentTime(): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: BUSINESS_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date());
}

export function getEffectivePrice(product: Pick<Product, 'price' | 'offerPrice' | 'isOffer'>): number {
  if (product.isOffer && product.offerPrice && product.offerPrice > 0 && product.offerPrice < product.price) {
    return product.offerPrice;
  }
  return product.price;
}

export function calculateProductCost(product: Product, ingredients: Ingredient[]): {
  ingredientsCost: number;
  totalCost: number;
  salePrice: number;
  profit: number;
  marginPercent: number;
  breakdown: { ingredient: Ingredient; quantity: number; subtotal: number }[];
} {
  const breakdown: { ingredient: Ingredient; quantity: number; subtotal: number }[] = [];
  let ingredientsCost = 0;

  for (const item of product.recipe) {
    const ing = ingredients.find((i) => i.id === item.ingredientId);
    if (ing) {
      const subtotal = item.quantity * ing.unitCost;
      ingredientsCost += subtotal;
      breakdown.push({ ingredient: ing, quantity: item.quantity, subtotal });
    }
  }

  const totalCost = Math.round(ingredientsCost + (product.extraProductionCost || 0));
  const salePrice = getEffectivePrice(product);
  const profit = salePrice - totalCost;
  const marginPercent = salePrice > 0 ? (profit / salePrice) * 100 : 0;

  return {
    ingredientsCost: Math.round(ingredientsCost),
    totalCost,
    salePrice,
    profit,
    marginPercent,
    breakdown,
  };
}

/**
 * Checks if a YYYY-MM-DD date string falls inside the selected period
 * relative to the latest data anchor date (today or max reference date).
 */
export function isDateInPeriod(dateStr: string, period: TimePeriod, referenceDateISO?: string): boolean {
  const ref = new Date((referenceDateISO || getTodayISO()) + 'T12:00:00');
  const target = new Date(dateStr + 'T12:00:00');
  const diffDays = Math.floor((ref.getTime() - target.getTime()) / (1000 * 60 * 60 * 24));

  if (period === 'daily') {
    return diffDays >= 0 && diffDays < 1;
  }
  if (period === 'weekly') {
    return diffDays >= 0 && diffDays < 7;
  }
  // monthly (last 30 days)
  return diffDays >= 0 && diffDays < 30;
}

/**
 * Simulates credit payoff with and without extra monthly capital payment
 * to show how fast the business can get out of debt and how much interest it saves.
 */
export function simulateCreditPayoff(credit: Credit, extraMonthlyPayment = 0): {
  regularMonths: number;
  regularTotalInterest: number;
  acceleratedMonths: number;
  acceleratedTotalInterest: number;
  monthsSaved: number;
  interestSaved: number;
  isStuck: boolean;
  schedule: { month: number; regularBalance: number; acceleratedBalance: number }[];
} {
  const rate = credit.monthlyInterestRate / 100;
  const maxMonths = 120;

  const runSim = (payment: number) => {
    let balance = credit.remainingBalance;
    let totalInterest = 0;
    let months = 0;
    const balances: number[] = [Math.round(balance)];

    if (balance <= 0) return { months: 0, totalInterest: 0, balances, stuck: false };

    const firstMonthInterest = balance * rate;
    if (payment <= firstMonthInterest) {
      return { months: maxMonths, totalInterest: firstMonthInterest * maxMonths, balances, stuck: true };
    }

    while (balance > 1 && months < maxMonths) {
      months++;
      const interest = balance * rate;
      totalInterest += interest;
      const principal = payment - interest;
      balance = Math.max(0, balance - principal);
      balances.push(Math.round(balance));
    }

    return { months, totalInterest: Math.round(totalInterest), balances, stuck: false };
  };

  const reg = runSim(credit.monthlyInstallment);
  const acc = runSim(credit.monthlyInstallment + extraMonthlyPayment);

  const chartLen = Math.min(Math.max(reg.balances.length, acc.balances.length), 36);
  const schedule: { month: number; regularBalance: number; acceleratedBalance: number }[] = [];
  for (let i = 0; i < chartLen; i++) {
    schedule.push({
      month: i,
      regularBalance: reg.balances[i] ?? 0,
      acceleratedBalance: acc.balances[i] ?? 0,
    });
  }

  return {
    regularMonths: reg.months,
    regularTotalInterest: reg.totalInterest,
    acceleratedMonths: acc.months,
    acceleratedTotalInterest: acc.totalInterest,
    monthsSaved: Math.max(0, reg.months - acc.months),
    interestSaved: Math.max(0, reg.totalInterest - acc.totalInterest),
    isStuck: reg.stuck,
    schedule,
  };
}

/**
 * Predictive analytics engine for next-month sales & required raw ingredients.
 * Dynamically adapts from day 1 using actual orders, products, and recipes.
 */
export function buildNextMonthForecast(
  orders: Order[],
  products: Product[],
  ingredients: Ingredient[]
) {
  // Solo los últimos 30 días: sumar todo el historial inflaría "este mes" y la proyección
  const validOrders = orders.filter((o) => o.status !== 'Cancelado' && isDateInPeriod(o.date, 'monthly'));
  const growthFactor = 1.12; // 12% conservative operational growth trend projection

  // Calculate active days span to annualize/monthly-normalize if data is fresh
  const dates = validOrders.map((o) => o.date).sort();
  let spanDays = 30;
  if (dates.length >= 2) {
    const first = new Date(dates[0] + 'T12:00:00').getTime();
    const last = new Date(dates[dates.length - 1] + 'T12:00:00').getTime();
    const rawSpan = Math.max(1, Math.round((last - first) / (1000 * 60 * 60 * 24)) + 1);
    spanDays = Math.min(30, Math.max(7, rawSpan));
  }
  const monthMultiplier = (30 / spanDays) * growthFactor;

  const productMovementMap = new Map<string, { packs: number; revenue: number; profit: number }>();

  let currentRevenue = 0;
  let currentPacks = 0;

  for (const order of validOrders) {
    currentRevenue += order.total;
    for (const item of order.items) {
      currentPacks += item.quantity;
      const existing = productMovementMap.get(item.productId) || { packs: 0, revenue: 0, profit: 0 };
      existing.packs += item.quantity;
      existing.revenue += item.quantity * item.unitPrice;
      existing.profit += item.quantity * (item.unitPrice - item.unitCost);
      productMovementMap.set(item.productId, existing);
    }
  }

  const productForecasts = products.map((product) => {
    const stats = productMovementMap.get(product.id) || { packs: 0, revenue: 0, profit: 0 };
    const projectedPacks = Math.max(
      stats.packs > 0 ? Math.ceil(stats.packs * monthMultiplier) : Math.ceil(product.minStock * 1.5),
      0
    );
    const price = getEffectivePrice(product);
    return {
      product,
      currentPacks: stats.packs,
      currentRevenue: stats.revenue,
      currentProfit: stats.profit,
      projectedPacks,
      projectedRevenue: projectedPacks * price,
    };
  });

  // Aggregate required ingredients based on projected packs * recipe
  const ingredientReqMap = new Map<string, number>();
  for (const pf of productForecasts) {
    for (const rec of pf.product.recipe) {
      const prev = ingredientReqMap.get(rec.ingredientId) || 0;
      ingredientReqMap.set(rec.ingredientId, prev + rec.quantity * pf.projectedPacks);
    }
  }

  const ingredientRequirements = ingredients.map((ing) => {
    const required = Number((ingredientReqMap.get(ing.id) || 0).toFixed(1));
    const deficit = Math.max(0, Number((required - ing.stock).toFixed(1)));
    const estimatedPurchaseCost = Math.round(deficit * ing.unitCost);
    return {
      ingredient: ing,
      required,
      inStock: ing.stock,
      deficit,
      estimatedPurchaseCost,
      coveragePercent: required > 0 ? Math.min(100, Math.round((ing.stock / required) * 100)) : 100,
    };
  });

  const projectedMonthlyRevenue = productForecasts.reduce((acc, p) => acc + p.projectedRevenue, 0);
  const projectedMonthlyPacks = productForecasts.reduce((acc, p) => acc + p.projectedPacks, 0);
  const totalEstimatedIngredientBudget = ingredientRequirements.reduce(
    (acc, r) => acc + r.estimatedPurchaseCost,
    0
  );

  return {
    currentRevenue,
    currentPacks,
    projectedMonthlyRevenue,
    projectedMonthlyPacks,
    totalEstimatedIngredientBudget,
    productForecasts: productForecasts.sort((a, b) => b.currentPacks - a.currentPacks),
    ingredientRequirements: ingredientRequirements.sort((a, b) => b.estimatedPurchaseCost - a.estimatedPurchaseCost),
  };
}

export function buildWhatsAppOrderUrl(params: {
  whatsappNumber: string;
  businessName: string;
  orderCode: string;
  customerName: string;
  deliveryType: 'domicilio' | 'recoger';
  address?: string;
  pickupAddress: string;
  notes?: string;
  items: { name: string; presentation: string; quantity: number; unitPrice: number }[];
  subtotal: number;
  deliveryFee: number;
  total: number;
}): { url: string; message: string } {
  const lines: string[] = [
    `Hola *${params.businessName}* 👋`,
    `Quiero confirmar mi pedido *#${params.orderCode}*:`,
    ``,
    `👤 *Cliente:* ${params.customerName}`,
    `📦 *Productos:*`,
  ];

  for (const item of params.items) {
    lines.push(
      `• ${item.quantity}x ${item.name} (${item.presentation}) — ${formatCOP(item.unitPrice)} c/u = *${formatCOP(item.quantity * item.unitPrice)}*`
    );
  }

  lines.push(``);
  lines.push(`🧾 *Subtotal:* ${formatCOP(params.subtotal)}`);
  if (params.deliveryType === 'domicilio') {
    lines.push(
      `🛵 *Modalidad:* Domicilio (${params.deliveryFee === 0 ? 'GRATIS' : formatCOP(params.deliveryFee)})`
    );
    lines.push(`📍 *Dirección:* ${params.address || 'Por confirmar'}`);
  } else {
    lines.push(`🏪 *Modalidad:* Recoger en el punto`);
    lines.push(`📍 *Punto de recogida:* ${params.pickupAddress}`);
  }

  lines.push(`💰 *TOTAL A PAGAR: ${formatCOP(params.total)}*`);
  if (params.notes?.trim()) {
    lines.push(`📝 *Notas:* ${params.notes.trim()}`);
  }
  lines.push(``);
  lines.push(`Enviado desde la tienda en línea ✅`);

  const message = lines.join('\n');
  const cleanPhone = params.whatsappNumber.replace(/\D/g, '');
  const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
  return { url, message };
}
