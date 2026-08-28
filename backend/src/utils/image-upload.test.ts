import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { catalogDraftSchema } from "../modules/catalog/catalog-draft.js";
import { validateImageUpload } from "./image-upload.js";
import { sanitizeRichContent } from "./rich-content.js";

describe("image quotas", () => {
  it("decodes valid images and returns trusted metadata", async () => {
    const data = await sharp({
      create: { width: 320, height: 180, channels: 3, background: "#663399" }
    }).png().toBuffer();

    await expect(validateImageUpload(data, "image/png")).resolves.toMatchObject({
      extension: "png",
      contentType: "image/png",
      width: 320,
      height: 180,
      frameCount: 1
    });
  });

  it("rejects images whose decoded dimensions exceed the configured boundary", async () => {
    const data = await sharp({
      create: { width: 6001, height: 1, channels: 3, background: "#000000" }
    }).png().toBuffer();

    await expect(validateImageUpload(data, "image/png")).rejects.toMatchObject({ statusCode: 413 });
  });

  it("limits embedded rich-content images and catalog gallery entries", () => {
    const html = Array.from({ length: 21 }, (_, index) => `<img src="https://example.test/${index}.jpg" alt="">`).join("");
    expect(() => sanitizeRichContent(JSON.stringify({ version: 2, html }))).toThrow(/at most 20 images/i);

    const mediaPhotos = Array.from({ length: 31 }, (_, index) => ({
      url: `https://example.test/${index}.jpg`,
      photoType: "backdrop" as const,
      sortOrder: index
    }));
    expect(() => catalogDraftSchema.parse({ type: "MOVIE", title: "Quota test", mediaPhotos })).toThrow(/at most 30 images/i);
  });

  it("keeps supported text colors and font families while removing unrelated inline styles", () => {
    const content = sanitizeRichContent(JSON.stringify({
      version: 2,
      html: '<p><span style="color: #a92840; font-family: Georgia, serif; font-size: 72px; background-image: url(https://example.test/tracker)">Styled text</span></p>'
    }));
    const parsed = JSON.parse(content) as { html: string };

    expect(parsed.html).toContain("color:#a92840");
    expect(parsed.html).toContain("font-family:Georgia, serif");
    expect(parsed.html).not.toContain("font-size");
    expect(parsed.html).not.toContain("background-image");
  });
});
