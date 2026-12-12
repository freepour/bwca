/** @type {import('next').NextConfig} */
const nextConfig = {
  // No `images` config on purpose: photos are plain <img> tags served by
  // Cloudinary, so Next's image optimizer (/_next/image) is unused. Allowing
  // res.cloudinary.com there would expose it, and Next 14's optimizer has
  // unpatched critical vulnerabilities. Same for Server Actions: none exist.
  env: {
    // Expose Cloudinary cloud name and API key to client for direct uploads
    NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME ||
      (process.env.CLOUDINARY_URL ? process.env.CLOUDINARY_URL.match(/cloudinary:\/\/\d+:[^@]+@(.+)/)?.[1] : ''),
    NEXT_PUBLIC_CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY ||
      (process.env.CLOUDINARY_URL ? process.env.CLOUDINARY_URL.match(/cloudinary:\/\/(\d+):/)?.[1] : ''),
  },
}

module.exports = nextConfig

