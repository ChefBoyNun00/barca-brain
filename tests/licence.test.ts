import { expect, it } from "vitest";
import { ALL_MOMENTS } from "@/config/moments";
import { licenceUrl } from "@/domain/licence";

it("finds the text of every free licence the photo search accepts", () => {
  expect(licenceUrl("CC BY-SA 4.0")).toBe("https://creativecommons.org/licenses/by-sa/4.0/");
  expect(licenceUrl("CC BY 2.0")).toBe("https://creativecommons.org/licenses/by/2.0/");
  expect(licenceUrl("CC BY-SA 3.0 de")).toBe("https://creativecommons.org/licenses/by-sa/3.0/de/");
  expect(licenceUrl("CC0")).toBe("https://creativecommons.org/publicdomain/zero/1.0/");
  expect(licenceUrl("Public domain")).toBeNull();
  expect(licenceUrl(null)).toBeNull();
});

it("agrees with the links written by hand for the background photos", () => {
  for (const { license, licenseUrl } of ALL_MOMENTS) {
    if (license.startsWith("CC")) expect(licenceUrl(license)).toBe(licenseUrl);
  }
});
