/** @type {import('next').NextConfig} */
const isPages = process.env.GITHUB_PAGES === "1";
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_BUILD: new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC",
    NEXT_PUBLIC_APP_BUILD: process.env.NEXT_PUBLIC_APP_BUILD || "",
  },
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || "",
  ...(isPages ? { output: "export", trailingSlash: true, images: { unoptimized: true } } : {}),
  // В облачной сборке (4 ГБ памяти) проверка типов внутри next build не помещается: её запускает SKIP_TYPECHECK=1, а tsc --noEmit идёт отдельно
  ...(process.env.SKIP_TYPECHECK === "1" ? { typescript: { ignoreBuildErrors: true }, eslint: { ignoreDuringBuilds: true }, experimental: { cpus: 1 } } : {}),
  webpack(config) {
    // необязательные платёжные модули Coinbase (x402) нам не нужны — заменяем заглушками
    config.resolve.alias = {
      ...config.resolve.alias,
      "@x402/core": false,
      "@x402/evm": false,
      "@x402/svm": false,
    };
    return config;
  },
};
export default nextConfig;
