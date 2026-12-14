// Free Cloudflare Worker that serves the Eventic site from a *.workers.dev address,
// for networks that block *.vercel.app. Paste this into a Cloudflare Worker.
// Guests connect to Cloudflare; Cloudflare fetches the page from Vercel.

const ORIGIN_HOST = "useeventic.vercel.app";

export default {
  async fetch(request) {
    const incoming = new URL(request.url);
    const publicHost = incoming.host;

    const target = new URL(request.url);
    target.protocol = "https:";
    target.host = ORIGIN_HOST;

    const headers = new Headers(request.headers);
    headers.set("host", ORIGIN_HOST);
    headers.set("x-forwarded-host", publicHost);

    const response = await fetch(target.toString(), {
      method: request.method,
      headers,
      body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
      redirect: "manual",
    });

    const out = new Response(response.body, response);

    // Keep redirects on the workers.dev address instead of the blocked vercel.app one
    const location = out.headers.get("location");
    if (location) {
      out.headers.set(
        "location",
        location.replaceAll(`https://${ORIGIN_HOST}`, `https://${publicHost}`)
      );
    }

    // Cookies set for the Vercel host must apply to the workers.dev host
    const cookies = response.headers.getSetCookie ? response.headers.getSetCookie() : [];
    if (cookies.length) {
      out.headers.delete("set-cookie");
      for (const c of cookies) {
        out.headers.append("set-cookie", c.replace(/;\s*domain=[^;]+/i, ""));
      }
    }

    return out;
  },
};
