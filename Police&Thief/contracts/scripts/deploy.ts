import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying PoliceAndThiefArena with:", deployer.address);

  const factory = await ethers.getContractFactory("PoliceAndThiefArena");
  const arena = await factory.deploy();
  await arena.waitForDeployment();

  const address = await arena.getAddress();
  console.log("PoliceAndThiefArena deployed to:", address);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
