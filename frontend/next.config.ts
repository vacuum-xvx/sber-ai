import type { NextConfig } from "next";

const config: NextConfig =
  process.env.NEXT_OUTPUT_STANDALONE === "1" ? { output: "standalone" } : {};

export default config;
