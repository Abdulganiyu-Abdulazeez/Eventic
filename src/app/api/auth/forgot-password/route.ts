import { NextResponse } from "next/server";
import { requestPasswordResetOtp } from "@/lib/store";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || "").trim().toLowerCase();

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Enter a valid email address." },
        { status: 400 }
      );
    }

    const result = await requestPasswordResetOtp(email);
    return NextResponse.json({
      sent: result.sent,
      devResetOtp: result.devOtp,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not send reset OTP." },
      { status: 500 }
    );
  }
}
