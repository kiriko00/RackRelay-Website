import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // OAuth callbacks contain one-use authorization codes. Do not include their
  // query strings in Next's development access logs or server-function args.
  logging: {
    incomingRequests: { ignore: [/\/api\/marketplaces\/[^/]+\/callback/, /\/auth\/(?:callback|confirm)/, /\/reset-password/] },
    serverFunctions: false,
  },
};

export default nextConfig;
