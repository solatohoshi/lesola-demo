import { afterEach, describe, expect, it, vi } from "vitest";
import { extractCatalogLink } from "./catalog-link-extractor.js";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("extractCatalogLink", () => {
  it("extracts an Open Library edition and its work metadata", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/books/OL123M.json")) {
        return Response.json({ title: "Edition title", publish_date: "March 2022", covers: [42], works: [{ key: "/works/OL456W" }] });
      }
      if (url.endsWith("/works/OL456W.json")) {
        return Response.json({ title: "Work title", description: { value: "A useful synopsis" }, authors: [{ author: { key: "/authors/OL7A" } }], subjects: ["Fiction", "Queer"] });
      }
      if (url.endsWith("/authors/OL7A.json")) return Response.json({ name: "Example Author" });
      return new Response("not found", { status: 404 });
    });

    await expect(extractCatalogLink("https://openlibrary.org/books/OL123M/edition-title")).resolves.toEqual({
      type: "BOOK",
      title: "Edition title",
      creator: "Example Author",
      description: "A useful synopsis",
      coverImageUrl: "https://covers.openlibrary.org/b/id/42-L.jpg",
      externalUrl: "https://openlibrary.org/books/OL123M/edition-title",
      releaseYear: 2022,
      tags: ["fiction", "queer"]
    });
    expect(fetchSpy).toHaveBeenCalledTimes(3);
  });

  it.each([
    "https://books.google.com/books?id=zyTCAlFPjgYC",
    "https://books.google.ca/books/edition/Example/zyTCAlFPjgYC?hl=en",
    "https://play.google.com/store/books/details/Example?id=zyTCAlFPjgYC"
  ])("extracts Google Books metadata from %s", async (externalUrl) => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({
      id: "zyTCAlFPjgYC",
      volumeInfo: {
        title: "Example Book",
        authors: ["First Author", "Second Author"],
        publishedDate: "2019-05-14",
        description: "Book description",
        categories: ["Young Adult Fiction", "LGBTQ+"],
        imageLinks: { thumbnail: "http://books.google.com/cover.jpg" }
      }
    }));

    await expect(extractCatalogLink(externalUrl)).resolves.toEqual({
      type: "BOOK",
      title: "Example Book",
      creator: "First Author, Second Author",
      description: "Book description",
      coverImageUrl: "https://books.google.com/cover.jpg",
      externalUrl,
      releaseYear: 2019,
      tags: ["young adult fiction", "lgbtq+"]
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://www.googleapis.com/books/v1/volumes/zyTCAlFPjgYC",
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
  });

  it("rejects Google Books pages that do not identify one volume", async () => {
    await expect(extractCatalogLink("https://books.google.com/books?q=queer+fiction")).rejects.toEqual(
      expect.objectContaining({ statusCode: 400 })
    );
  });
});
