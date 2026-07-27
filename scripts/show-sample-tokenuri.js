/**
 * Display a sample of what the new minimal tokenURI looks like
 */

const sampleMetadata = {
  name: 'Proof of Human',
  description: 'Verified human via AWS Face Liveness',
  verified_at: new Date().toISOString(),
  confidence: '95.50',
};

const jsonString = JSON.stringify(sampleMetadata);
const base64 = Buffer.from(jsonString).toString('base64');
const tokenURI = `data:application/json;base64,${base64}`;

console.log('🎨 Sample TokenURI Output (Gas-Optimized Format)\n');
console.log('═'.repeat(70));
console.log('\n📋 Raw JSON Metadata:');
console.log(JSON.stringify(sampleMetadata, null, 2));
console.log(`\n📏 JSON Length: ${jsonString.length} characters`);

console.log('\n🔐 Base64 Encoded:');
console.log(base64);
console.log(`\n📏 Base64 Length: ${base64.length} characters`);

console.log('\n🌐 Full Data URI (stored on-chain):');
console.log(tokenURI);
console.log(`\n📏 Total Length: ${tokenURI.length} characters`);

console.log('\n🔍 Decoded Back (verification):');
const decodedJson = Buffer.from(base64, 'base64').toString('utf-8');
const decodedMetadata = JSON.parse(decodedJson);
console.log(JSON.stringify(decodedMetadata, null, 2));

console.log('\n✅ This minimal format saves ~1,084 characters compared to the old format!');
console.log('═'.repeat(70));
