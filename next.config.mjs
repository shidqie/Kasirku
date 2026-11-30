/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  transpilePackages: ["lucide-react"],
  async rewrites() {
    return [{ source: "/owner/produk/ubah", destination: "/ubah-produk.html" }];
  },
};

export default nextConfig;
