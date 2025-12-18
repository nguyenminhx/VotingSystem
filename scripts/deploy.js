const { ethers } = require("hardhat");

async function main() {
    console.log("🚀 Deploying VotingSystem contract...\n");

    const [deployer] = await ethers.getSigners();
    console.log("Deploying with account:", deployer.address);
    console.log("Account balance:", ethers.formatEther(await ethers.provider.getBalance(deployer.address)), "ETH\n");

    // Deploy contract
    const VotingSystem = await ethers.getContractFactory("VotingSystem");
    const votingSystem = await VotingSystem.deploy();
    await votingSystem.waitForDeployment();

    const contractAddress = await votingSystem.getAddress();
    console.log("✅ VotingSystem deployed to:", contractAddress);

    // Log role identifiers for reference
    console.log("\n📋 Role Identifiers:");
    console.log("DEFAULT_ADMIN_ROLE:", await votingSystem.DEFAULT_ADMIN_ROLE());
    console.log("ELECTION_OFFICIAL_ROLE:", await votingSystem.ELECTION_OFFICIAL_ROLE());
    console.log("VOTER_ROLE:", await votingSystem.VOTER_ROLE());

    // Create a sample election for testing
    console.log("\n🗳️ Creating sample election...");

    const now = Math.floor(Date.now() / 1000);
    const startTime = now + 60; // Starts in 1 minute
    const endTime = now + 3600; // Ends in 1 hour

    const tx = await votingSystem.createElection(
        "Sample Election 2024",
        "This is a sample election for demonstration",
        startTime,
        endTime
    );
    await tx.wait();

    console.log("✅ Sample election created!");
    console.log("   Election ID: 1");
    console.log("   Start Time:", new Date(startTime * 1000).toLocaleString());
    console.log("   End Time:", new Date(endTime * 1000).toLocaleString());

    // Add sample candidates
    console.log("\n👥 Adding sample candidates...");
    await (await votingSystem.addCandidate(1, "Alice Johnson")).wait();
    await (await votingSystem.addCandidate(1, "Bob Smith")).wait();
    await (await votingSystem.addCandidate(1, "Charlie Brown")).wait();
    console.log("✅ Added 3 candidates: Alice Johnson, Bob Smith, Charlie Brown");

    console.log("\n" + "=".repeat(50));
    console.log("📋 Deployment Summary:");
    console.log("=".repeat(50));
    console.log("Contract Address:", contractAddress);
    console.log("Owner/Admin:", deployer.address);
    console.log("Election Count:", (await votingSystem.electionCount()).toString());
    console.log("=".repeat(50));

    // Return contract info for frontend
    return {
        contractAddress,
        deployerAddress: deployer.address
    };
}

main()
    .then((result) => {
        console.log("\n✅ Deployment completed successfully!");
        process.exit(0);
    })
    .catch((error) => {
        console.error("❌ Deployment failed:", error);
        process.exit(1);
    });
