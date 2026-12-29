import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js";

/** @returns {import('next').NextConfig} */
export default function config(phase) {
  return {
    // `npm run dev` and `npm run build` use separate folders, so one never breaks the other
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",
    output: "standalone",
    images: { unoptimized: true },
  };
}
