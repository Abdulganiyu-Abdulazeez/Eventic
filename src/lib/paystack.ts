import crypto from "node:crypto";

export interface NigerianBank {
  name: string;
  code: string;
}

export const FALLBACK_NIGERIAN_BANKS: NigerianBank[] = [
  { name: "Guaranty Trust Bank (GTBank)", code: "058" },
  { name: "Access Bank", code: "044" },
  { name: "Zenith Bank", code: "057" },
  { name: "First Bank of Nigeria", code: "011" },
  { name: "United Bank for Africa (UBA)", code: "033" },
  { name: "Kuda Bank", code: "50211" },
  { name: "OPay", code: "999992" },
  { name: "Moniepoint MFB", code: "50515" },
  { name: "PalmPay", code: "999991" },
  { name: "Fidelity Bank", code: "070" },
  { name: "Stanbic IBTC Bank", code: "221" },
  { name: "Sterling Bank", code: "232" },
  { name: "Union Bank of Nigeria", code: "032" },
  { name: "Wema Bank", code: "035" },
  { name: "First City Monument Bank (FCMB)", code: "214" },
  { name: "Polaris Bank", code: "076" },
  { name: "Providus Bank", code: "101" },
];

export function isPaystackLiveConfigured(): boolean {
  return Boolean(process.env.PAYSTACK_SECRET_KEY);
}

export function generatePaystackReference(prefix = "EVT"): string {
  const rand = crypto.randomBytes(5).toString("hex").toUpperCase();
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function listNigerianBanks(): Promise<NigerianBank[]> {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    return FALLBACK_NIGERIAN_BANKS;
  }

  try {
    const res = await fetch("https://api.paystack.co/bank?country=nigeria", {
      headers: { Authorization: `Bearer ${secretKey}` },
      next: { revalidate: 3600 },
    });
    const data = (await res.json()) as {
      status?: boolean;
      data?: Array<{ name: string; code: string; active?: boolean }>;
    };
    if (res.ok && data.status && Array.isArray(data.data)) {
      return data.data
        .filter((b) => b.active !== false)
        .map((b) => ({ name: b.name, code: b.code }));
    }
  } catch {
    // fallback below
  }
  return FALLBACK_NIGERIAN_BANKS;
}

export async function resolveBankAccount(
  accountNumber: string,
  bankCode: string
): Promise<{ accountName: string; accountNumber: string; mode: "live" | "simulator" }> {
  const cleanAcc = accountNumber.replace(/\D/g, "");
  if (cleanAcc.length !== 10) {
    throw new Error("Enter a valid 10-digit Nigerian bank account number.");
  }

  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    return {
      accountNumber: cleanAcc,
      accountName: "VERIFIED HOST ACCOUNT",
      mode: "simulator",
    };
  }

  const res = await fetch(
    `https://api.paystack.co/bank/resolve?account_number=${encodeURIComponent(
      cleanAcc
    )}&bank_code=${encodeURIComponent(bankCode)}`,
    {
      headers: { Authorization: `Bearer ${secretKey}` },
    }
  );
  const data = (await res.json()) as {
    status?: boolean;
    message?: string;
    data?: { account_name: string; account_number: string };
  };

  if (!res.ok || !data.status || !data.data) {
    throw new Error(
      data.message || "Could not verify that account number with the selected bank."
    );
  }

  return {
    accountNumber: data.data.account_number,
    accountName: data.data.account_name,
    mode: "live",
  };
}

/**
 * Dynamically creates a Paystack Subaccount for a celebrant/host so that
 * incoming cash gifts and Aso Ebi payments automatically settle into their
 * Nigerian bank account while Eventic retains its configured platform fee %.
 */
export async function createDynamicSubaccount(input: {
  businessName: string;
  bankCode: string;
  accountNumber: string;
  percentageCharge: number;
}): Promise<{
  subaccountCode: string;
  settlementBank: string;
  accountNumber: string;
  mode: "live" | "simulator";
}> {
  const cleanAcc = input.accountNumber.replace(/\D/g, "");
  if (cleanAcc.length !== 10) {
    throw new Error("Account number must be 10 digits.");
  }

  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    const bank =
      FALLBACK_NIGERIAN_BANKS.find((b) => b.code === input.bankCode)?.name ||
      input.bankCode;
    return {
      subaccountCode: `ACCT_${crypto.randomBytes(6).toString("hex")}`,
      settlementBank: bank,
      accountNumber: cleanAcc,
      mode: "simulator",
    };
  }

  const res = await fetch("https://api.paystack.co/subaccount", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      business_name: input.businessName.slice(0, 80),
      settlement_bank: input.bankCode,
      account_number: cleanAcc,
      percentage_charge: Math.max(0, Math.min(25, Number(input.percentageCharge ?? 0))),
    }),
  });

  const data = (await res.json()) as {
    status?: boolean;
    message?: string;
    data?: {
      subaccount_code: string;
      settlement_bank: string;
      account_number: string;
    };
  };

  if (!res.ok || !data.status || !data.data) {
    throw new Error(data.message || "Could not create automatic payout account.");
  }

  return {
    subaccountCode: data.data.subaccount_code,
    settlementBank: data.data.settlement_bank,
    accountNumber: data.data.account_number,
    mode: "live",
  };
}

export interface PaystackInitRequest {
  email: string;
  amountNgn: number;
  reference: string;
  callbackUrl?: string;
  subaccountCode?: string;
  metadata?: Record<string, unknown>;
}

export interface PaystackInitResponse {
  mode: "live" | "simulator";
  reference: string;
  authorizationUrl?: string;
  amountNgn: number;
  autoRoutedToHost: boolean;
}

export async function initializePaystackTransaction(
  payload: PaystackInitRequest
): Promise<PaystackInitResponse> {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;

  if (!secretKey) {
    return {
      mode: "simulator",
      reference: payload.reference,
      amountNgn: payload.amountNgn,
      autoRoutedToHost: Boolean(payload.subaccountCode),
    };
  }

  const body: Record<string, unknown> = {
    email: payload.email,
    amount: Math.round(payload.amountNgn * 100),
    currency: "NGN",
    reference: payload.reference,
    callback_url: payload.callbackUrl,
    metadata: payload.metadata,
  };

  if (payload.subaccountCode) {
    body.subaccount = payload.subaccountCode;
    body.bearer = "subaccount";
  }

  const response = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = (await response.json()) as {
    status: boolean;
    message?: string;
    data?: { authorization_url: string; reference: string };
  };

  if (!response.ok || !data.status || !data.data) {
    throw new Error(data.message || "Unable to initialize online checkout.");
  }

  return {
    mode: "live",
    reference: data.data.reference,
    authorizationUrl: data.data.authorization_url,
    amountNgn: payload.amountNgn,
    autoRoutedToHost: Boolean(payload.subaccountCode),
  };
}

export async function verifyPaystackTransaction(reference: string): Promise<{
  verified: boolean;
  mode: "live" | "simulator";
  amountNgn?: number;
}> {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;

  if (!secretKey) {
    return {
      verified: reference.startsWith("EVT"),
      mode: "simulator",
    };
  }

  const response = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      headers: { Authorization: `Bearer ${secretKey}` },
    }
  );

  const data = (await response.json()) as {
    status: boolean;
    data?: { status: string; amount: number };
  };

  return {
    verified: Boolean(data.status && data.data?.status === "success"),
    mode: "live",
    amountNgn: data.data ? Math.round(data.data.amount / 100) : undefined,
  };
}

export function verifyPaystackWebhookSignature(
  rawBody: string,
  signature: string | null
): boolean {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey || !signature) return false;

  const expected = crypto
    .createHmac("sha512", secretKey)
    .update(rawBody)
    .digest("hex");

  return crypto.timingSafeEqual(
    Buffer.from(expected, "utf8"),
    Buffer.from(signature, "utf8")
  );
}
