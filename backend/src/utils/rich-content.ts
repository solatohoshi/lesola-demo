import sanitizeHtml from "sanitize-html";
import { HttpError } from "./http.js";

const MAX_EMBEDDED_IMAGES = 20;

const sanitizeMarkup = (html: string) => sanitizeHtml(html, {
  allowedTags: ["p", "br", "h2", "h3", "blockquote", "ul", "ol", "li", "strong", "b", "em", "i", "u", "a", "figure", "img", "figcaption", "div", "span"],
  allowedAttributes: {
    a: ["href", "target", "rel"],
    img: ["src", "alt"],
    figure: ["class"],
    div: ["class"],
    span: ["style"]
  },
  allowedStyles: {
    span: {
      color: [/^(?:#[\da-f]{3,8}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%deg]+\)|[a-z]+)$/i],
      "font-family": [/^[a-z\d\s,'"-]+$/i]
    }
  },
  allowedClasses: {
    figure: ["contentImage", "editor-image", "small", "medium", "full", "left", "center", "right", "align-left", "align-center", "align-right"],
    div: ["align-left", "align-center", "align-right"]
  },
  allowedSchemes: ["http", "https"],
  allowProtocolRelative: false,
  nonTextTags: ["script", "style", "textarea", "option", "xmp", "noembed", "noframes", "noscript", "iframe"],
  transformTags: {
    a: (_tagName, attribs) => ({ tagName: "a", attribs: { ...attribs, target: "_blank", rel: "noreferrer noopener" } })
  },
  exclusiveFilter(frame) {
    if (frame.tag !== "img") return false;
    const src = frame.attribs.src ?? "";
    return !/^https?:\/\//i.test(src) && !src.startsWith("/uploads/");
  }
});

export function sanitizeRichContent(value: string) {
  let parsed: { version?: unknown; html?: unknown };
  try {
    parsed = JSON.parse(value) as { version?: unknown; html?: unknown };
  } catch {
    // Legacy plain text is intentionally kept as text and escaped by the client.
    return value;
  }
  if (parsed.version === 2 && typeof parsed.html === "string") {
    const html = sanitizeMarkup(parsed.html);
    if ((html.match(/<img\b/gi) ?? []).length > MAX_EMBEDDED_IMAGES) {
      throw new HttpError(400, `Rich content may contain at most ${MAX_EMBEDDED_IMAGES} images.`);
    }
    return JSON.stringify({ version: 2, html });
  }
  return value;
}
