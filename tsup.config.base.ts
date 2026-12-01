import { type Options } from "tsup";

export const baseConfig: Options = {
  format: ["esm"],
  dts: true,
  sourcemap: false,
  clean: true,
  outDir: "dist",
  minify: true,
};
