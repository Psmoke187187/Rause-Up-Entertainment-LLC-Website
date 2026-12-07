# Raise Up Originals integration

This local preparation is based on published commit `f17d0c69c7dbdbeaa15ecf4833893cdf238a3670`.
The current `apparel.html` stays unchanged until all eleven actual Printful records are available and the explicit local render command runs.

`data/originals-copy.json` contains the approved public copy, planned color order, sizes, and price tiers. It contains no supplier identifiers, product links, image links, or private artwork paths.

## Actual Printful data required

Supply one JSON object containing a `products` array with all eleven records. No sample identifiers or speculative URLs are included here.

| Field per product | Required value |
| --- | --- |
| `slug` | Exact approved slug in `data/originals-copy.json` |
| `printfulProductId` | Actual newly created Printful product ID |
| `url` | Actual published Raise Up Apparel Quick Store product URL |
| `sizes` | `XS`, `S`, `M`, `L`, `XL`, `2XL`, `3XL` |
| `sizePrices` | Integer USD cents: XS through XL `1999`, 2XL `2199`, 3XL `2399`; capture after applying and verifying in Printful |
| `images` | Eight primary official front mockups, one for each approved color |
| `additionalViews` | Available alternate official front poses; omit blank back views |

When the selected official style supplies only one front view per color, an empty `additionalViews` array requires `frontViewCount: 1` and `frontViewsVerified: true` in the production input. This reflects observed Printful availability while retaining all eight front color images. Other styles require an alternate front view. The published collection uses eleven distinct lead photo styles.

Each image record needs `color`, `url`, and `style`. Optional `width` and `height` must be observed native pixel dimensions. Optional `alt` may describe the actual mockup. Product links must use the existing Raise Up Apparel Quick Store; image links must use an official Printful CDN. Front designs must be visible and verified by the product-creation owner.

The approved `slug` is a join key for the copy manifest, not a guessed Quick Store address. Keep the actual observed product URL unchanged.

Primary color photos may arrive in any order. The renderer uses the approved color ordering and places all eight before alternate views, preserving the existing gallery's color-swatch index contract. Photo-style buttons point to the first image of each actual style. Choose different lead mockup styles across the eleven shirts; the command reports their count for review.

## Commands

Run from this checkout, passing the real records file:

```sh
node tools/render-originals-apparel.cjs --products /absolute/path/to/actual-printful-records.json --check
```

The check validates all eleven records and renders in memory without changing any file. Missing records, reused identifiers or URLs, wrong size prices, incomplete color sets, and missing alternate styles stop the command before any HTML write.

After the product-creation owner verifies the actual links, prices, variants, and front mockups:

```sh
node tools/render-originals-apparel.cjs --products /absolute/path/to/actual-printful-records.json --write
```

This writes local `apparel.html` and `data/originals-apparel.json` only. It inserts eleven cards before **More Raise Up favorites**, retains the existing seventeen cards and gallery behavior, uses **Buy Now**, and displays XS–XL $19.99, 2XL $21.99, and 3XL $23.99. Re-running replaces the bounded Originals section rather than adding duplicates.

The normalized public catalog excludes local artwork files and production notes. The renderer performs no network calls, supplier changes, Git push, or deployment. Actual supplier publication and website publication remain separate owner-controlled steps.

## Verification

```sh
node --test tests/originals-renderer.test.cjs
```

Tests use real existing Christmas product metadata in memory to check ordering, validation, escaping, preservation of the existing page, and idempotency. They do not fabricate supplier links or IDs and do not write product cards into the website.
