import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import PublicInvitationPage, { generateMetadata } from "@/app/(public)/i/[slug]/page";

afterEach(cleanup);

describe("PublicInvitationPage (Live Preview Route)", () => {
  it("renders demo-royal-elegant live preview page without error", async () => {
    const pageJsx = await PublicInvitationPage({
      params: Promise.resolve({ slug: "demo-royal-elegant" }),
      searchParams: Promise.resolve({}),
    });

    render(pageJsx);

    expect(screen.getByTestId("public-invitation")).toBeInTheDocument();
    // Opening screen should be rendered
    expect(screen.getByTestId("opening-cover-canvas")).toBeInTheDocument();
  });

  it("personalizes guest greeting in live preview with query param ?to=", async () => {
    const pageJsx = await PublicInvitationPage({
      params: Promise.resolve({ slug: "demo-royal-elegant" }),
      searchParams: Promise.resolve({ to: "budi-santoso" }),
    });

    render(pageJsx);

    expect(screen.getByTestId("public-invitation")).toBeInTheDocument();
    expect(screen.getByTestId("greeting-name")).toHaveTextContent("Budi Santoso");
  });

  it("handles unknown slug by throwing notFound", async () => {
    await expect(
      PublicInvitationPage({
        params: Promise.resolve({ slug: "non-existent-slug-xyz" }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow();
  });

  it("generates rich Open Graph metadata for WhatsApp preview with title, date, and image", async () => {
    const meta = await generateMetadata({
      params: Promise.resolve({ slug: "demo-royal-elegant" }),
      searchParams: Promise.resolve({ to: "Voni Anggelia & Keluarga" }),
    });

    expect(meta.title).toContain("Royal Elegant");
    // Open Graph title matches WhatsApp preview card format
    expect(meta.openGraph?.title).toMatch(/^The Wedding of/i);
    expect(meta.openGraph?.title).toContain("Danang & Sekar");

    // Open Graph description contains event date
    expect(meta.openGraph?.description).toBeDefined();
    expect(meta.openGraph?.description).toContain("2026");

    // Open Graph image is absolute URL
    expect(meta.openGraph?.images).toBeDefined();
    const images = Array.isArray(meta.openGraph?.images)
      ? meta.openGraph.images
      : [meta.openGraph?.images];
    expect(images.length).toBeGreaterThan(0);
    const firstImage = images[0] as { url: string; width?: number; height?: number };
    expect(firstImage.url).toMatch(/^https?:\/\//);
    expect(firstImage.width).toBe(1200);
    expect(firstImage.height).toBe(630);

    // Twitter card
    const twitter = meta.twitter as { card?: string; title?: string } | undefined;
    expect(twitter?.card).toBe("summary_large_image");
    expect(twitter?.title).toMatch(/^The Wedding of/i);

    // Canonical link contains guest parameter
    expect(meta.alternates?.canonical).toContain("to=Voni%20Anggelia%20%26%20Keluarga");
  });

  it("formats non-wedding event titles cleanly without 'The Wedding of' prefix", async () => {
    const { extractGroomBrideNames, extractEventDateFormatted, extractCoverPhotoUrl } = await import(
      "@/features/invitations/service"
    );

    // Non-wedding event (Aqiqah)
    const aqiqahTitle = "Tasyakuran Aqiqah - Arash Shaquille Attaqi";
    const aqiqahData = {
      nama_anak: "Arash Shaquille Attaqi",
      tanggal_acara: "7 November 2026",
      foto_anak: "https://example.com/arash.jpg",
    };

    const names = extractGroomBrideNames(aqiqahData, aqiqahTitle);
    // Should NOT invent groom/bride names for an Aqiqah event
    expect(names).toBeUndefined();

    const dateFormatted = extractEventDateFormatted(aqiqahData);
    expect(dateFormatted).toBe("7 November 2026");

    // Must ignore birth date (e.g. tanggal_lahir / 2001-08-01) and pick the actual event date
    const aqiqahDataWithBirth = {
      nama_anak: "Arash Shaquille Attaqi",
      tanggal_lahir: "2001-08-01",
      tanggal_acara: "7 November 2026",
    };
    expect(extractEventDateFormatted(aqiqahDataWithBirth)).toBe("7 November 2026");

    const coverPhoto = extractCoverPhotoUrl(aqiqahData);
    expect(coverPhoto).toBe("https://example.com/arash.jpg");
  });

  it("extracts and formats event.datetime object (local + timeZone) for invitation metadata", async () => {
    const { extractEventDateFormatted } = await import("@/features/invitations/service");

    const dataWithDatetime = {
      "event.datetime": {
        local: "2026-12-25T09:00",
        timeZone: "Asia/Jakarta",
      },
      waktu: "09.00 WIB",
    };

    expect(extractEventDateFormatted(dataWithDatetime)).toBe("Jumat, 25 Desember 2026");
  });

  it("falls back to document.variables default for event.datetime when data has no date keys", async () => {
    const { extractEventDateFormatted } = await import("@/features/invitations/service");

    const mockDoc = {
      variables: [
        {
          key: "event.datetime",
          type: "datetime",
          label: "Waktu Acara",
          default: {
            local: "2026-11-28T09:00",
            timeZone: "Asia/Jakarta",
          },
          required: true,
        },
      ],
    } as unknown as Parameters<typeof extractEventDateFormatted>[1];

    expect(extractEventDateFormatted({}, mockDoc)).toBe("Sabtu, 28 November 2026");
  });
});
