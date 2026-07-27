/**
 * Compare old vs new tokenURI string lengths to show gas savings
 */

// OLD VERSION (with embedded SVG)
const oldMetadata = {
  name: 'Proof of Human',
  description: 'This Soulbound Token certifies that the holder has passed AWS Face Liveness verification, proving they are a unique human.',
  image: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KICA8cmVjdCB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgZmlsbD0iIzRGNDZFNSIvPgogIDx0ZXh0IHg9IjUwJSIgeT0iNDAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iNDgiIGZpbGw9IndoaXRlIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIj7wn5GkPC90ZXh0PgogIDx0ZXh0IHg9IjUwJSIgeT0iNzAlIiBmb250LWZhbWlseT0iQXJpYWwiIGZvbnQtc2l6ZT0iMTYiIGZpbGw9IndoaXRlIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIj5Qcm9vZiBvZiBIdW1hbjwvdGV4dD4KPC9zdmc+',
  attributes: [
    {
      trait_type: 'Verified At',
      value: '2026-07-22T10:30:00.000Z',
      display_type: 'date',
    },
    {
      trait_type: 'Confidence Score',
      value: '95.50',
    },
    {
      trait_type: 'Verification Method',
      value: 'AWS Face Liveness',
    },
    {
      trait_type: 'Recipient',
      value: '0x1234567890123456789012345678901234567890',
    },
  ],
};

// NEW VERSION (minimal, no image)
const newMetadata = {
  name: 'Proof of Human',
  description: 'Verified human via AWS Face Liveness',
  verified_at: '2026-07-22T10:30:00.000Z',
  confidence: '95.50',
};

// Convert to JSON strings
const oldJson = JSON.stringify(oldMetadata);
const newJson = JSON.stringify(newMetadata);

// Convert to base64 (what gets stored on-chain)
const oldBase64 = Buffer.from(oldJson).toString('base64');
const newBase64 = Buffer.from(newJson).toString('base64');

// Full data URIs
const oldUri = `data:application/json;base64,${oldBase64}`;
const newUri = `data:application/json;base64,${newBase64}`;

console.log('📊 TokenURI String Length Comparison\n');
console.log('═'.repeat(70));

console.log('\n📦 JSON Metadata (before base64 encoding):');
console.log(`  OLD: ${oldJson.length} characters`);
console.log(`  NEW: ${newJson.length} characters`);
console.log(`  📉 Reduction: ${oldJson.length - newJson.length} characters (${((1 - newJson.length / oldJson.length) * 100).toFixed(1)}% smaller)`);

console.log('\n🔐 Base64 Encoded:');
console.log(`  OLD: ${oldBase64.length} characters`);
console.log(`  NEW: ${newBase64.length} characters`);
console.log(`  📉 Reduction: ${oldBase64.length - newBase64.length} characters (${((1 - newBase64.length / oldBase64.length) * 100).toFixed(1)}% smaller)`);

console.log('\n🌐 Full Data URI (stored on-chain via _setTokenURI):');
console.log(`  OLD: ${oldUri.length} characters`);
console.log(`  NEW: ${newUri.length} characters`);
console.log(`  📉 Reduction: ${oldUri.length - newUri.length} characters (${((1 - newUri.length / oldUri.length) * 100).toFixed(1)}% smaller)`);

console.log('\n💰 Gas Cost Impact:');
console.log('  Each character stored on-chain costs ~68 gas (SSTORE operation)');
console.log(`  Estimated gas saved per mint: ~${((oldUri.length - newUri.length) * 68).toLocaleString()} gas`);
console.log('  At ~25 gwei gas price: ~0.0017 AVAX saved per mint (rough estimate)');

console.log('\n📋 Sample Output:');
console.log('\n  OLD tokenURI:');
console.log(`  ${oldUri.substring(0, 100)}...`);
console.log(`  (Total: ${oldUri.length} chars)\n`);
console.log('  NEW tokenURI:');
console.log(`  ${newUri}`);
console.log(`  (Total: ${newUri.length} chars)\n`);

console.log('═'.repeat(70));
console.log('\n✅ Summary: New format is ~70% smaller, significantly reducing gas costs!');
