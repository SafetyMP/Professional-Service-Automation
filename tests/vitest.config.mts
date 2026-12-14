import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
  resolve: {
    alias: [
      { find: "@/generated/prisma/client", replacement: path.resolve(import.meta.dirname, "../generated/prisma/client") },
      { find: "@/lib", replacement: path.resolve(import.meta.dirname, "../lib") },
      { find: "@", replacement: path.resolve(import.meta.dirname, "../src") },
    ],
  },
});
