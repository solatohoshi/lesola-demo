import { describe, expect, it } from "vitest";
import { catalogSourceIdentity } from "./catalog-source.js";

describe("catalogSourceIdentity", () => {
  it.each([
    "https://books.google.com/books?id=zyTCAlFPjgYC",
    "https://books.google.co.uk/books/edition/Example/zyTCAlFPjgYC",
    "https://play.google.com/store/books/details/Example?id=zyTCAlFPjgYC"
  ])("identifies Google Books volume links from %s", (url) => {
    expect(catalogSourceIdentity(url)).toEqual({
      sourceProvider: "google_books_volume",
      sourceId: "zyTCAlFPjgYC"
    });
  });

  it("does not identify Google Books search pages as a catalog source", () => {
    expect(catalogSourceIdentity("https://books.google.com/books?q=queer+fiction")).toBeNull();
    expect(catalogSourceIdentity("https://books.google.com.example.test/books?id=zyTCAlFPjgYC")).toBeNull();
  });
});
