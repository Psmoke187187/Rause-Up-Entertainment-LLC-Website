'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { prepareProducts, renderCard, renderApparelPage } = require('../tools/render-originals-apparel.cjs');

const root = path.resolve(__dirname, '..');
const existing = JSON.parse(fs.readFileSync(path.join(root, 'data/christmas-apparel.json'), 'utf8')).products.slice(0, 2);
const baseHtml = fs.readFileSync(path.join(root, 'apparel.html'), 'utf8')
  .replace(/    <!-- BEGIN RAISE UP ORIGINALS -->[\s\S]*?    <!-- END RAISE UP ORIGINALS -->\n?/, '');

// Exercise the renderer with actual published products, identifiers, and images.
// These records are only used in memory, never inserted into the site files.
function fixture() {
  return {
    copy: {
      product: existing[0].product,
      products: existing.map(product => ({
        slug: product.id, title: product.title, description: product.description,
        colors: product.images.map(image => image.color),
      })),
    },
    supplied: {
      products: existing.map(product => ({
        slug: product.id, printfulProductId: product.printfulProductId,
        url: product.url, sizes: [...product.sizes], sizePrices: { ...product.sizePrices },
        images: product.images.map(image => ({ ...image })).reverse(),
        additionalViews: product.additionalViews.map(image => ({ ...image })),
      })),
    },
  };
}

test('primary photos follow approved color order and alternate styles follow the eight swatches', () => {
  const { copy, supplied } = fixture();
  const [product] = prepareProducts(copy, supplied);
  assert.deepEqual(product.images.map(image => image.color), copy.products[0].colors);
  const html = renderCard(product);
  assert.equal((html.match(/data-color-index=/g) || []).length, 8);
  assert.match(html, /data-photo-index="8" aria-pressed="false">Classic male model/);
  const photos = [...html.matchAll(/<img src="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(photos, [...product.images, ...product.additionalViews].map(image => image.url));
  assert.match(html, /XS–XL \$19\.99 · 2XL \$21\.99 · 3XL \$23\.99/);
  assert.match(html, />Buy Now<\/a>/);
});

test('missing actual records, product IDs, or product URLs are rejected', () => {
  const missing = fixture();
  missing.supplied.products.pop();
  assert.throws(() => prepareProducts(missing.copy, missing.supplied), /missing 1 real Printful record/);
  const noId = fixture();
  delete noId.supplied.products[0].printfulProductId;
  assert.throws(() => prepareProducts(noId.copy, noId.supplied), /actual printfulProductId is required/);
  const noUrl = fixture();
  delete noUrl.supplied.products[0].url;
  assert.throws(() => prepareProducts(noUrl.copy, noUrl.supplied), /url is required/);
});

test('wrong size pricing and incomplete photo or style sets are rejected', () => {
  const price = fixture();
  price.supplied.products[0].sizePrices['2XL'] = 1999;
  assert.throws(() => prepareProducts(price.copy, price.supplied), /confirmed size prices/);
  const colors = fixture();
  colors.supplied.products[0].images.pop();
  assert.throws(() => prepareProducts(colors.copy, colors.supplied), /exactly eight primary color photos/);
  const style = fixture();
  style.supplied.products[0].additionalViews = [];
  assert.throws(() => prepareProducts(style.copy, style.supplied), /at least one alternate front mockup/);
});

test('a verified single-front official style retains all eight color photos without adding blank backs', () => {
  const { copy, supplied } = fixture();
  const record = supplied.products[0];
  record.additionalViews = [];
  record.frontViewCount = 1;
  assert.throws(() => prepareProducts(copy, supplied), /confirm the selected official style/);
  record.frontViewsVerified = true;
  const [product] = prepareProducts(copy, supplied);
  assert.equal(product.images.length, 8);
  assert.equal(product.additionalViews.length, 0);
  assert.equal((renderCard(product).match(/<img src=/g) || []).length, 8);
});

test('reused supplier IDs, product links, and mockup images are rejected', () => {
  const id = fixture();
  id.supplied.products[1].printfulProductId = id.supplied.products[0].printfulProductId;
  assert.throws(() => prepareProducts(id.copy, id.supplied), /duplicate Printful product ID/);
  const link = fixture();
  link.supplied.products[1].url = link.supplied.products[0].url;
  assert.throws(() => prepareProducts(link.copy, link.supplied), /product URL was assigned to more than one shirt/);
  const image = fixture();
  image.supplied.products[0].images[1].url = image.supplied.products[0].images[0].url;
  assert.throws(() => prepareProducts(image.copy, image.supplied), /mockup URL was reused/);
});

test('product copy and image alt text are escaped as text', () => {
  const { copy, supplied } = fixture();
  const [product] = prepareProducts(copy, supplied);
  product.title = 'Bear & "Crew" <Studio>';
  product.description = '<script>untrusted copy</script>';
  product.images[0].alt = 'Front "view" <graphic>';
  const html = renderCard(product);
  assert.match(html, /Bear &amp; &quot;Crew&quot; &lt;Studio&gt;/);
  assert.match(html, /&lt;script&gt;untrusted copy&lt;\/script&gt;/);
  assert.match(html, /alt="Front &quot;view&quot; &lt;graphic&gt;"/);
  assert.doesNotMatch(html, /<script>/);
});

test('section insertion preserves every existing card and gallery script and is idempotent', () => {
  const { copy, supplied } = fixture();
  const products = prepareProducts(copy, supplied);
  const updated = renderApparelPage(baseHtml, products);
  const existingCards = baseHtml.match(/<article class="product-card"[\s\S]*?<\/article>/g);
  assert.equal(existingCards.length, 17);
  existingCards.forEach(card => assert.ok(updated.includes(card)));
  assert.equal((updated.match(/<article class="product-card"/g) || []).length, 19);
  assert.ok(updated.indexOf('id="originalsGrid"') < updated.indexOf('<h2>More Raise Up favorites</h2>'));
  assert.ok(updated.endsWith(baseHtml.slice(baseHtml.lastIndexOf('  <script>'))));
  assert.equal(renderApparelPage(updated, products), updated);
});

test('CLI write request with no supplier records leaves apparel and public catalog untouched', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'raiseup-originals-check-'));
  try {
    const input = path.join(temp, 'empty-records.json');
    fs.writeFileSync(input, JSON.stringify({ products: [] }));
    const before = fs.readFileSync(path.join(root, 'apparel.html'));
    const catalog = path.join(root, 'data/originals-apparel.json');
    const catalogBefore = fs.existsSync(catalog) ? fs.readFileSync(catalog) : null;
    const result = spawnSync(process.execPath, [path.join(root, 'tools/render-originals-apparel.cjs'), '--products', input, '--write'], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /missing 11 real Printful record/);
    assert.deepEqual(fs.readFileSync(path.join(root, 'apparel.html')), before);
    if (catalogBefore) assert.deepEqual(fs.readFileSync(catalog), catalogBefore);
    else assert.equal(fs.existsSync(catalog), false);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
