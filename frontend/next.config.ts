import type { NextConfig } from "next";

const config: NextConfig = {
  agentRules: false,
  output: process.env.NEXT_OUTPUT_STANDALONE === "1" ? "standalone" : undefined,
};

export default config;
