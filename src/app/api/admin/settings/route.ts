import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { getPlatformSettings, updatePlatformSettings } from "@/lib/store";

export async function GET() {
  const settings = await getPlatformSettings();
  return NextResponse.json({ settings });
}

export async function PATCH(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.allowed) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const settings = await updatePlatformSettings({
      platformName: body.platformName,
      supportEmail: body.supportEmail,
      supportWhatsapp: body.supportWhatsapp,
      paystackFeePercent:
        body.paystackFeePercent !== undefined
          ? Number(body.paystackFeePercent)
          : undefined,
      celebrationPriceNgn:
        body.celebrationPriceNgn !== undefined
          ? Number(body.celebrationPriceNgn)
          : undefined,
      royalPriceNgn:
        body.royalPriceNgn !== undefined ? Number(body.royalPriceNgn) : undefined,
      grandPriceNgn:
        body.grandPriceNgn !== undefined ? Number(body.grandPriceNgn) : undefined,
      requireHostApproval: body.requireHostApproval,
      allowPublicSignups: body.allowPublicSignups,
      maintenanceMode: body.maintenanceMode,
      defaultPrimaryColor: body.defaultPrimaryColor,
      defaultSecondaryColor: body.defaultSecondaryColor,
    });

    return NextResponse.json({ settings });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save settings." },
      { status: 500 }
    );
  }
}
