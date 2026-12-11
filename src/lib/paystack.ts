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

async function fetchPaystackWithRetry(
  url: string,
  init: RequestInit,
  options?: { retries?: number; timeoutMs?: number }
): Promise<Response> {
  const retries = options?.retries ?? 3;
  const timeoutMs = options?.timeoutMs ?? 12000;
  let lastError: unknown;

  for (let attempt = 1; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        ...init,
        cache: "no-store",
        signal: controller.signal,
      });
      clearTimeout(timer);

      // Retry transient 5xx / 429 errors from Paystack edge/gateway
      if ((response.status >= 500 || response.status === 429) && attempt < retries) {
        await new Promise((r) => setTimeout(r, 450 * attempt * attempt));
        continue;
      }
      return response;
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 450 * attempt * attempt));
        continue;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Network error reaching payment verification endpoint.");
}

export async function listNigerianBanks(): Promise<NigerianBank[]> {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    return FALLBACK_NIGERIAN_BANKS;
  }

  try {
    const res = await fetchPaystackWithRetry(
      "https://api.paystack.co/bank?country=nigeria",
      {
        headers: { Authorization: `Bearer ${secretKey}` },
      },
      { retries: 2, timeoutMs: 8000 }
    );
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

  const res = await fetchPaystackWithRetry(
    `https://api.paystack.co/bank/resolve?account_number=${encodeURIComponent(
      cleanAcc
    )}&bank_code=${encodeURIComponent(bankCode)}`,
    {
      headers: { Authorization: `Bearer ${secretKey}` },
    },
    { retries: 2, timeoutMs: 10000 }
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
 * Nigerian bank account while Eventic retains its configured platform fee % (default 0%).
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

  const res = await fetchPaystackWithRetry(
    "https://api.paystack.co/subaccount",
    {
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
    },
    { retries: 2, timeoutMs: 12000 }
  );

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

export async function fetchSubaccountDetails(subaccountCode: string): Promise<{
  verified: boolean;
  active: boolean;
  subaccountCode: string;
  businessName?: string;
  settlementBank?: string;
  accountNumber?: string;
  percentageCharge?: number;
  mode: "live" | "simulator";
  error?: string;
}> {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    return {
      verified: Boolean(subaccountCode),
      active: Boolean(subaccountCode),
      subaccountCode,
      percentageCharge: 0,
      mode: "simulator",
    };
  }

  try {
    const res = await fetchPaystackWithRetry(
      `https://api.paystack.co/subaccount/${encodeURIComponent(subaccountCode)}`,
      {
        headers: { Authorization: `Bearer ${secretKey}` },
      },
      { retries: 2, timeoutMs: 10000 }
    );
    const data = (await res.json()) as {
      status?: boolean;
      message?: string;
      data?: {
        subaccount_code: string;
        business_name: string;
        settlement_bank: string;
        account_number: string;
        percentage_charge: number;
        active?: boolean;
        is_verified?: boolean;
      };
    };

    if (!res.ok || !data.status || !data.data) {
      return {
        verified: false,
        active: false,
        subaccountCode,
        mode: "live",
        error: data.message || "Subaccount not found on Paystack.",
      };
    }

    return {
      verified: true,
      active: data.data.active !== false,
      subaccountCode: data.data.subaccount_code,
      businessName: data.data.business_name,
      settlementBank: data.data.settlement_bank,
      accountNumber: data.data.account_number,
      percentageCharge: Number(data.data.percentage_charge ?? 0),
      mode: "live",
    };
  } catch (err) {
    return {
      verified: false,
      active: false,
      subaccountCode,
      mode: "live",
      error: err instanceof Error ? err.message : "Could not reach Paystack right now.",
    };
  }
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

  const response = await fetchPaystackWithRetry(
    "https://api.paystack.co/transaction/initialize",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
    { retries: 3, timeoutMs: 12000 }
  );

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

export interface PaystackVerifyResult {
  verified: boolean;
  state: "verified" | "pending" | "failed" | "network_error";
  mode: "live" | "simulator";
  amountNgn?: number;
  paystackStatus?: string;
  transactionId?: string;
  gatewayResponse?: string;
  error?: string;
}

export async function verifyPaystackTransaction(
  reference: string,
  expectedAmountNgn?: number
): Promise<PaystackVerifyResult> {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;

  if (!secretKey) {
    const ok = reference.startsWith("EVT");
    return {
      verified: ok,
      state: ok ? "verified" : "failed",
      mode: "simulator",
      amountNgn: expectedAmountNgn,
      paystackStatus: ok ? "success" : "failed",
    };
  }

  try {
    const response = await fetchPaystackWithRetry(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        headers: { Authorization: `Bearer ${secretKey}` },
      },
      { retries: 3, timeoutMs: 12000 }
    );

    const data = (await response.json()) as {
      status?: boolean;
      message?: string;
      data?: {
        id?: number | string;
        status?: string;
        amount?: number;
        currency?: string;
        gateway_response?: string;
      };
    };

    if (!response.ok && response.status >= 500) {
      return {
        verified: false,
        state: "network_error",
        mode: "live",
        error: data.message || `Payment gateway returned HTTP ${response.status}.`,
      };
    }

    const tx = data.data;
    const paystackStatus = tx?.status?.toLowerCase() || "";
    const paidAmountNgn =
      typeof tx?.amount === "number" ? Math.round(tx.amount / 100) : undefined;

    if (data.status && paystackStatus === "success") {
      // Strictly verify currency and paid amount against our server ledger
      if (tx?.currency && tx.currency.toUpperCase() !== "NGN") {
        return {
          verified: false,
          state: "failed",
          mode: "live",
          amountNgn: paidAmountNgn,
          paystackStatus,
          error: `Unexpected currency: ${tx.currency}`,
        };
      }
      if (
        typeof expectedAmountNgn === "number" &&
        expectedAmountNgn > 0 &&
        typeof paidAmountNgn === "number" &&
        paidAmountNgn < expectedAmountNgn
      ) {
        return {
          verified: false,
          state: "failed",
          mode: "live",
          amountNgn: paidAmountNgn,
          paystackStatus,
          error: `Paid amount (₦${paidAmountNgn.toLocaleString()}) is less than required amount (₦${expectedAmountNgn.toLocaleString()}).`,
        };
      }

      return {
        verified: true,
        state: "verified",
        mode: "live",
        amountNgn: paidAmountNgn,
        paystackStatus,
        transactionId: tx?.id ? String(tx.id) : undefined,
        gatewayResponse: tx?.gateway_response,
      };
    }

    if (
      paystackStatus === "ongoing" ||
      paystackStatus === "pending" ||
      paystackStatus === "processing" ||
      paystackStatus === "queued"
    ) {
      return {
        verified: false,
        state: "pending",
        mode: "live",
        amountNgn: paidAmountNgn,
        paystackStatus,
        gatewayResponse: tx?.gateway_response,
        error: "Transaction is still processing at the bank. Please re-check in a few seconds.",
      };
    }

    return {
      verified: false,
      state: "failed",
      mode: "live",
      amountNgn: paidAmountNgn,
      paystackStatus: paystackStatus || "unknown",
      gatewayResponse: tx?.gateway_response,
      error: tx?.gateway_response || data.message || "Payment was not completed.",
    };
  } catch (err) {
    return {
      verified: false,
      state: "network_error",
      mode: "live",
      error:
        err instanceof Error
          ? err.message
          : "Network timeout while double-checking transaction with payment processor.",
    };
  }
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

  const expectedBuf = Buffer.from(expected, "utf8");
  const sigBuf = Buffer.from(signature.trim(), "utf8");
  if (expectedBuf.length !== sigBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, sigBuf);
}
