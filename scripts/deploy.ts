import hre from "hardhat";
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  console.log("\n🚀 Starting deployment to Avalanche Fuji Testnet...\n");

  // Get deployer account
  const [deployer] = await hre.ethers.getSigners();
  console.log("📍 Deploying contracts with account:", deployer.address);

  // Check deployer balance
  const balance = await hre.ethers.provider.getBalance(deployer.address);
  const balanceInAVAX = hre.ethers.formatEther(balance);
  console.log("💰 Deployer AVAX balance:", balanceInAVAX, "AVAX");

  if (balance === 0n) {
    throw new Error("❌ ERROR: Deployer wallet has zero AVAX balance. Please fund your wallet before deployment.");
  }

  console.log("\n---\n");

  // Deploy ProofOfHumanSBT
  console.log("📝 Deploying ProofOfHumanSBT contract...");
  const ProofOfHumanSBT = await hre.ethers.getContractFactory("ProofOfHumanSBT");
  const sbt = await ProofOfHumanSBT.deploy();
  await sbt.waitForDeployment();
  const sbtAddress = await sbt.getAddress();
  console.log("✅ ProofOfHumanSBT deployed to:", sbtAddress);

  // Deploy Airdrop contract with SBT address
  console.log("\n📝 Deploying Airdrop contract...");
  const Airdrop = await hre.ethers.getContractFactory("Airdrop");
  const airdrop = await Airdrop.deploy(sbtAddress);
  await airdrop.waitForDeployment();
  const airdropAddress = await airdrop.getAddress();
  console.log("✅ Airdrop deployed to:", airdropAddress);

  console.log("\n---\n");

  // Save contract ABIs and addresses
  const contractsDir = path.join(__dirname, "..", "src", "contracts");
  if (!fs.existsSync(contractsDir)) {
    fs.mkdirSync(contractsDir, { recursive: true });
  }

  // Save SBT contract info
  const sbtArtifact = await hre.ethers.getContractFactory("ProofOfHumanSBT");
  const sbtData = {
    address: sbtAddress,
    abi: JSON.parse(sbtArtifact.interface.formatJson())
  };
  fs.writeFileSync(
    path.join(contractsDir, "SBT.json"),
    JSON.stringify(sbtData, null, 2)
  );
  console.log("💾 SBT contract info saved to src/contracts/SBT.json");

  // Save Airdrop contract info
  const airdropArtifact = await hre.ethers.getContractFactory("Airdrop");
  const airdropData = {
    address: airdropAddress,
    abi: JSON.parse(airdropArtifact.interface.formatJson())
  };
  fs.writeFileSync(
    path.join(contractsDir, "Airdrop.json"),
    JSON.stringify(airdropData, null, 2)
  );
  console.log("💾 Airdrop contract info saved to src/contracts/Airdrop.json");

  // Deployment summary
  console.log("\n" + "=".repeat(70));
  console.log("🎉 DEPLOYMENT SUCCESSFUL!");
  console.log("=".repeat(70));
  console.log("\n📋 Deployment Summary:");
  console.log("   Network: Avalanche Fuji Testnet");
  console.log("   Chain ID: 43113");
  console.log("\n📄 Deployed Contracts:");
  console.log(`   ProofOfHumanSBT: ${sbtAddress}`);
  console.log(`   Airdrop: ${airdropAddress}`);
  console.log("\n🔍 Explorer Links:");
  console.log(`   ProofOfHumanSBT: https://testnet.snowtrace.io/address/${sbtAddress}`);
  console.log(`   Airdrop: https://testnet.snowtrace.io/address/${airdropAddress}`);
  console.log("\n" + "=".repeat(70) + "\n");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n❌ Deployment failed:", error.message);
    process.exit(1);
  });
