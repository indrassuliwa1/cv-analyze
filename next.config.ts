import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Parser PDF/DOCX berjalan di Node.js dan tidak boleh di-bundle oleh server bundler.
  serverExternalPackages: ["unpdf", "mammoth"],
  allowedDevOrigins: ["192.168.241.1"],
};

export default nextConfig;
