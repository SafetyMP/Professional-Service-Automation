import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const theme = readFileSync("src/app/globals.css", "utf8");

function luminance(token: string, opacity = 1) {
  const hex = theme.match(new RegExp(`--color-${token}:\\s*#([0-9a-f]{6});`, "i"))?.[1];
  if (!hex) throw new Error(`Missing theme color ${token}`);
  // Primary and destructive buttons use 90% opacity on hover over white cards.
  const [r, g, b] = Array.from(Buffer.from(hex, "hex"), (byte) => {
    const v = (byte / 255) * opacity + (1 - opacity);
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test("signed-in navigation, actions, status badges and small labels retain AA contrast", () => {
  const pairs = [
    ["sidebar-active", "primary-foreground"], ["primary", "primary-foreground"],
    ["primary", "primary-muted"], ["destructive", "destructive-foreground"],
    ["success", "success-muted"], ["warning", "warning-muted"], ["info", "info-muted"],
    ["muted-foreground", "background"], ["muted-foreground", "muted"], ["muted-foreground", "card"],
  ];
  for (const [dark, light] of pairs) {
    const ratio = (luminance(light) + 0.05) / (luminance(dark) + 0.05);
    expect(ratio, `${dark} with ${light}`).toBeGreaterThanOrEqual(4.5);
  }
  for (const token of ["primary", "destructive"]) {
    expect(1.05 / (luminance(token, 0.9) + 0.05), token + " hover").toBeGreaterThanOrEqual(4.5);
  }
});
