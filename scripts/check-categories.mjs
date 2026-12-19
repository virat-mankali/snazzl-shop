// Run from the shop repo: node scripts/check-categories.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

function categories(path, key = 'productCategories') {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  });
  const exports = {};
  runInNewContext(outputText, { exports, require: () => 0 }); // Mobile image imports aren't needed.
  return JSON.parse(JSON.stringify(exports[key].map(({ label, sections }) => ({
    label,
    sections: sections.map(({ title, items }) => ({ title, items })),
  }))));
}

const shop = categories('../../snazzl-convex/convex/lib/productOptions.ts');
const webPath = ['snazzl-web-parity', 'snazzl-landing']
  .map(repo => '../../' + repo + '/lib/shop-categories.ts')
  .find(path => existsSync(new URL(path, import.meta.url)));
assert.ok(webPath, 'Check out the website alongside the customer app');
const website = categories(webPath, 'departments');
const customer = categories('../../snazzl-customer-main/src/constants/product-categories.ts');
assert.deepEqual(shop, customer, 'Shop categories must match the customer app');
assert.deepEqual(shop, website, 'Shop categories must match the website');
assert.deepEqual(shop.find(c => c.label === 'Unisex').sections.map(s => s.title), ['Tops', 'Bottoms', 'Outerwear']);
console.log(`Category parity passed: ${shop.length} categories, ${shop.flatMap(c => c.sections).length} sections, ${shop.flatMap(c => c.sections.flatMap(s => s.items)).length} product types.`);
