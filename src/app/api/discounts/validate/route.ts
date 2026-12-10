import { NextResponse } from "next/server";
import { requireHostApi } from "@/lib/auth";
import { evaluateDiscountForPlan, normalizeDiscountCode } from "@/lib/discounts";
import { findDiscountCodeByCode, getPlatformSettings } from "@/lib/store";
import { getPricingPlans, type PlanTier } from "@/lib/types";

export async function POST(request: Request) {
  const auth = await requireHostApi();
  if (!auth.allowed) {
    return NextResponse.json(
      { error: auth.reason || "Sign in to apply a discount code." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const rawCode = String(body.code || "");
    const cleanCode = normalizeDiscountCode(rawCode);
    const tier = (body.planTier || "royal") as PlanTier;

    if (!cleanCode) {
      return NextResponse.json(
        { error: "Enter a discount code to apply." },
        { status: 400 }
      );
    }

    const settings = await getPlatformSettings();
    const plans = getPricingPlans(settings);
    const plan = plans.find((p) => p.id === tier) ?? plans[1];

    const record = await findDiscountCodeByCode(cleanCode);
    const evaluation = evaluateDiscountForPlan(record, plan.id, plan.priceNgn);

    if (!evaluation.valid) {
      return NextResponse.json(
        { ...evaluation, error: evaluation.reason },
        { status: 400 }
      );
    }

    return NextResponse.json(evaluation, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not validate code." },
      { status: 500 }
    );
  }
}
