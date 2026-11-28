import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: process.env.NEXT_OUTPUT_STANDALONE === "true" ? "standalone" : undefined,
  serverExternalPackages: ["@electric-sql/pglite", "pg", "nodemailer"],
};

export default nextConfig;
