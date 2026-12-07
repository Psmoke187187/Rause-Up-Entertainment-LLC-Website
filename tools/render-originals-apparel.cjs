#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const BEGIN = '    <!-- BEGIN RAISE UP ORIGINALS -->';
const END = '    <!-- END RAISE UP ORIGINALS -->';
const FAVORITES = '    <div class="collection-intro"><h2>More Raise Up favorites</h2></div>';
const COLORS = {
  Black: '#0c0c0c', Navy: '#212642', Maroon: '#721d37', Red: '#d0071e',
  Forest: '#223e25', 'Dark Grey Heather': '#3e3c3d',
  'Athletic Heather': '#cececc', Silver: '#e3e3dd',
};
const SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'];
const PRICES = { XS: 1999, S: 1999, M: 1999, L: 1999, XL: 1999, '2XL': 2199, '3XL': 2399 };
const IMAGE_HOSTS = new Set(['cdn.printful.me', 'files.cdn.printful.com']);

function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}

function text(value, label) {
  requireValue(typeof value === 'string' && value.trim().length > 0, `${label} is required.`);
  return value.trim();
}

function escape(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

function publicUrl(value, label, kind) {
  const raw = text(value, label);
  let url;
  try { url = new URL(raw); } catch { throw new Error(`${label} must be a complete public HTTPS URL.`); }
  requireValue(url.protocol === 'https:' && !url.username && !url.password, `${label} must use HTTPS without credentials.`);
  if (kind === 'product') {
    requireValue(url.hostname === 'raiseupapparel.printful.me' && /^\/product\/[^/]+\/?$/.test(url.pathname), `${label} must be the actual Raise Up Apparel Quick Store product URL.`);
  } else {
    requireValue(IMAGE_HOSTS.has(url.hostname) && url.pathname !== '/', `${label} must be an official Printful image URL.`);
  }
  requireValue(!/[<>\s]/.test(raw), `${label} contains invalid URL characters.`);
  return raw;
}

function photo(input, label) {
  requireValue(input && typeof input === 'object', `${label} must be an image record.`);
  const result = {
    color: text(input.color, `${label}.color`),
    url: publicUrl(input.url, `${label}.url`, 'image'),
    style: text(input.style, `${label}.style`),
  };
  requireValue(Object.hasOwn(COLORS, result.color), `${label}.color is outside the approved eight colors.`);
  for (const key of ['width', 'height']) {
    if (input[key] !== undefined) {
      requireValue(Number.isSafeInteger(input[key]) && input[key] > 0, `${label}.${key} must be a positive pixel dimension.`);
      result[key] = input[key];
    }
  }
  if (input.alt !== undefined) result.alt = text(input.alt, `${label}.alt`);
  return result;
}

function prepareProducts(copy, supplied) {
  requireValue(Array.isArray(copy?.products) && copy.products.length > 0, 'Approved product copy is missing.');
  requireValue(Array.isArray(supplied?.products), 'The Printful input must contain a products array.');
  const expected = new Set(copy.products.map(p => p.slug));
  requireValue(expected.size === copy.products.length, 'Approved copy contains duplicate slugs.');
  const provided = new Map();
  for (const record of supplied.products) {
    const slug = text(record?.slug, 'Product slug');
    requireValue(expected.has(slug), `Unexpected product slug: ${slug}.`);
    requireValue(!provided.has(slug), `Duplicate product slug: ${slug}.`);
    provided.set(slug, record);
  }
  const missing = [...expected].filter(slug => !provided.has(slug));
  requireValue(missing.length === 0, `No page changes: missing ${missing.length} real Printful record(s): ${missing.join(', ')}.`);
  const seenIds = new Set(), seenLinks = new Set(), seenImages = new Set();
  return copy.products.map(approved => {
    const raw = provided.get(approved.slug);
    const prefix = approved.slug;
    const productId = typeof raw.printfulProductId === 'string' && /^\d+$/.test(raw.printfulProductId) ? Number(raw.printfulProductId) : raw.printfulProductId;
    requireValue(Number.isSafeInteger(productId) && productId > 0, `${prefix}: actual printfulProductId is required.`);
    requireValue(!seenIds.has(productId), `${prefix}: duplicate Printful product ID.`);
    seenIds.add(productId);
    const url = publicUrl(raw.url, `${prefix}.url`, 'product');
    requireValue(!seenLinks.has(url), `${prefix}: product URL was assigned to more than one shirt.`);
    seenLinks.add(url);
    requireValue(Array.isArray(raw.sizes) && raw.sizes.length === SIZES.length && new Set(raw.sizes).size === SIZES.length && SIZES.every(size => raw.sizes.includes(size)), `${prefix}: confirm all sizes XS–3XL.`);
    requireValue(raw.sizePrices && Object.keys(raw.sizePrices).length === SIZES.length && SIZES.every(size => raw.sizePrices[size] === PRICES[size]), `${prefix}: confirmed size prices must be XS–XL $19.99, 2XL $21.99, 3XL $23.99.`);
    requireValue(Array.isArray(raw.images) && raw.images.length === 8, `${prefix}: supply exactly eight primary color photos.`);
    const primary = raw.images.map((image, index) => photo(image, `${prefix}.images[${index}]`));
    const byColor = new Map(primary.map(image => [image.color, image]));
    requireValue(byColor.size === 8, `${prefix}: primary color photos must cover eight different colors.`);
    requireValue(Array.isArray(approved.colors) && approved.colors.length === 8 && new Set(approved.colors).size === 8 && approved.colors.every(color => byColor.has(color)), `${prefix}: primary photos do not match the approved color plan.`);
    const images = approved.colors.map(color => byColor.get(color));
    requireValue(Array.isArray(raw.additionalViews), `${prefix}: supply the verified alternate front views array.`);
    requireValue(raw.additionalViews.length > 0 || (raw.frontViewCount === 1 && raw.frontViewsVerified === true), `${prefix}: supply at least one alternate front mockup, or confirm the selected official style has exactly one front view.`);
    const additionalViews = raw.additionalViews.map((image, index) => photo(image, `${prefix}.additionalViews[${index}]`));
    const allPhotos = [...images, ...additionalViews];
    const styles = [...new Set(allPhotos.map(image => image.style))];
    requireValue(styles.length >= 2 || (raw.frontViewCount === 1 && raw.frontViewsVerified === true), `${prefix}: include the available alternate front photo styles.`);
    for (const image of allPhotos) {
      requireValue(!seenImages.has(image.url), `${prefix}: a mockup URL was reused; each photo must show its actual product and view.`);
      seenImages.add(image.url);
    }
    return {
      slug: approved.slug, title: approved.title, description: approved.description,
      artworkAltText: approved.artworkAltText, printfulProductId: productId, url,
      product: copy.product, currency: 'USD', unitAmount: 1999, maxUnitAmount: 2399,
      priceLabel: 'From $19.99', sizes: [...SIZES], sizePrices: { ...PRICES },
      images, additionalViews, mockupStyle: images[0].style, mockupStyles: styles,
    };
  });
}

function renderCard(product) {
  const title = escape(product.title);
  const photos = [...product.images, ...product.additionalViews];
  const styleIndices = new Map();
  photos.forEach((image, index) => { if (!styleIndices.has(image.style)) styleIndices.set(image.style, index); });
  const figures = photos.map(image => {
    const caption = `${image.color} · ${image.style}`;
    const dimensions = ['width', 'height'].map(key => image[key] ? ` ${key}="${image[key]}"` : '').join('');
    return `            <figure>\n              <img src="${escape(image.url)}" alt="${escape(image.alt || `${product.title} in ${caption}`)}"${dimensions} loading="lazy" decoding="async">\n              <figcaption>${escape(caption)}</figcaption>\n            </figure>`;
  }).join('\n');
  const swatches = product.images.map((image, index) => `            <button type="button" data-color-index="${index}" aria-pressed="${index === 0}" aria-label="Preview ${escape(image.color)}" title="${escape(image.color)}"><span style="background:${COLORS[image.color]}"></span></button>`).join('\n');
  const views = [...styleIndices].map(([style, index]) => `            <button type="button" data-photo-index="${index}" aria-pressed="${index === 0}">${escape(style)}</button>`).join('\n');
  return `      <article class="product-card" data-product-id="${product.printfulProductId}" data-collection="originals" data-product-slug="${escape(product.slug)}">
        <div class="product-art">
          <div class="shirt-photos" tabindex="0" role="region" aria-label="${title} photos">
${figures}
          </div>
          <div class="shirt-photo-controls" hidden>
            <button class="btn" type="button" data-photo-step="-1" aria-label="Previous ${title} photo">Previous</button>
            <span>8 colors · ${styleIndices.size} ${styleIndices.size === 1 ? 'style' : 'styles'}</span>
            <button class="btn" type="button" data-photo-step="1" aria-label="Next ${title} photo">Next</button>
          </div>
          <div class="shirt-swatches" hidden aria-label="${title} color previews" role="group">
${swatches}
          </div>
          <div class="shirt-views" hidden role="group" aria-label="${title} photo styles">
${views}
          </div>
        </div>
        <div class="product-body">
          <p class="tag">From $19.99</p>
          <h3>${title}</h3>
          <p class="shirt-description">${escape(product.description)}</p>
          <p class="shirt-details">Bella + Canvas 3001 · 8 colors<br>XS–XL $19.99 · 2XL $21.99 · 3XL $23.99</p>
          <div class="hero-actions">
            <a class="btn" href="${escape(product.url)}">See more photos</a>
            <a class="btn primary" href="${escape(product.url)}" aria-label="Buy Now — ${title}">Buy Now</a>
          </div>
        </div>
      </article>`;
}

function renderSection(products) {
  return `${BEGIN}
    <div class="collection-intro" id="raiseUpOriginals">
      <p class="eyebrow">Raise Up Originals</p>
      <h2>Find your kind of original.</h2>
      <p>${products.length} original designs spanning music, nature, playful animals, fantasy, and positive graphics. Bella + Canvas 3001 Unisex Staple T-Shirts in eight colors and sizes XS–3XL.</p>
      <div class="shirt-price-guide" aria-label="Raise Up Originals shirt prices by size"><span><strong>XS–XL</strong> $19.99</span><span><strong>2XL</strong> $21.99</span><span><strong>3XL</strong> $23.99</span></div>
      <p>Made to order. Shipping and tax calculated at checkout.</p>
    </div>
    <section id="originalsGrid" class="shop-grid christmas-grid originals-grid" aria-label="Raise Up Originals T-shirts">
${products.map(renderCard).join('\n')}
    </section>
${END}`;
}

function renderApparelPage(html, products) {
  const block = renderSection(products);
  const hasBegin = html.includes(BEGIN), hasEnd = html.includes(END);
  requireValue(hasBegin === hasEnd, 'The existing Originals section has incomplete markers.');
  let result;
  if (hasBegin) {
    requireValue(html.split(BEGIN).length === 2 && html.split(END).length === 2, 'The existing Originals section has duplicate markers.');
    const start = html.indexOf(BEGIN), end = html.indexOf(END) + END.length;
    requireValue(end > start, 'The existing Originals section markers are out of order.');
    result = html.slice(0, start) + block + html.slice(end);
  } else {
    requireValue(html.split(FAVORITES).length === 2, 'Could not locate the single More Raise Up favorites insertion point.');
    result = html.replace(FAVORITES, `${block}\n${FAVORITES}`);
  }
  const description = 'Shop Raise Up Originals, Christmas designs, and favorite graphic tees. Bella + Canvas 3001 shirts from $19.99, with prices by size.';
  result = result.replace(/(<meta name="description" content=")[^"]*(">)/, (_, start, end) => start + escape(description) + end);
  result = result.replace(/(<div class="page-head">[\s\S]*?<h1>Raise Up Apparel<\/h1>\s*)<p>[\s\S]*?<\/p>/, (_, start) => start + '<p>Original artwork for studio days, everyday style, and the holidays. Browse different models, lifestyle scenes, and product views. Tap a color or photo style to find your favorite, then choose your size when you order.</p>');
  if (!result.includes('href="#raiseUpOriginals"')) {
    result = result.replace(/(<div class="page-head">[\s\S]*?)(<\/div>)/, (_, start, end) => start + '<p class="hero-actions"><a class="btn primary" href="#raiseUpOriginals">Shop new designs</a></p>\n    ' + end);
  }
  const controlsRule = '    .originals-grid .shirt-photo-controls .btn{padding:4px 8px;font-size:14px}';
  if (!result.includes(controlsRule)) result = result.replace('  </style>', controlsRule + '\n  </style>');
  return result;
}

function main(args = process.argv.slice(2)) {
  if (args.includes('--help')) {
    console.log('Usage: node tools/render-originals-apparel.cjs --products /absolute/path/to/actual-printful-records.json [--check | --write]\n\nDefault: validate and render in memory only. --write updates local apparel.html and data/originals-apparel.json after every required record passes. No network or publishing actions. See docs/originals-integration.md for the actual-data contract.');
    return;
  }
  requireValue(args.every((arg, index) => ['--products', '--check', '--write'].includes(arg) || args[index - 1] === '--products'), 'Unknown argument. Use --help.');
  requireValue(!(args.includes('--check') && args.includes('--write')), 'Choose --check or --write.');
  const fileIndex = args.indexOf('--products');
  requireValue(fileIndex >= 0 && args[fileIndex + 1] && !args[fileIndex + 1].startsWith('--'), 'Supply --products with the actual Printful records file. No page changes made.');
  const supplied = JSON.parse(fs.readFileSync(path.resolve(args[fileIndex + 1]), 'utf8'));
  const copy = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/originals-copy.json'), 'utf8'));
  const products = prepareProducts(copy, supplied);
  const pagePath = path.join(ROOT, 'apparel.html');
  const html = renderApparelPage(fs.readFileSync(pagePath, 'utf8'), products);
  const write = args.includes('--write');
  if (write) {
    fs.writeFileSync(pagePath, html);
    fs.writeFileSync(path.join(ROOT, 'data/originals-apparel.json'), JSON.stringify({ collection: copy.collection, products }, null, 2) + '\n');
  }
  const leadStyles = [...new Set(products.map(product => product.mockupStyle))];
  console.log(JSON.stringify({ mode: write ? 'wrote local files only' : 'check only; no files changed', productCount: products.length, colorPhotos: products.length * 8, totalPhotos: products.reduce((sum, product) => sum + product.images.length + product.additionalViews.length, 0), distinctLeadStyles: leadStyles.length, leadStyles, outputHtml: write ? pagePath : null, outputCatalog: write ? path.join(ROOT, 'data/originals-apparel.json') : null }, null, 2));
}

if (require.main === module) {
  try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}

module.exports = { prepareProducts, renderCard, renderSection, renderApparelPage };
