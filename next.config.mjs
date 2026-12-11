/** @type {import('next').NextConfig} */
const nextConfig = {
  // The browser test runs its own dev server beside yours: it needs its own build folder.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "image.tmdb.org",
        pathname: "/t/p/**",
      },
    ],
  },
};

export default nextConfig;
