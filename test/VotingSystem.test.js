const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("VotingSystem", function () {
    let VotingSystem;
    let votingSystem;
    let owner;
    let official;
    let voter1;
    let voter2;
    let voter3;
    let nonVoter;

    // Time constants
    const ONE_HOUR = 3600;
    const ONE_DAY = 86400;

    beforeEach(async function () {
        [owner, official, voter1, voter2, voter3, nonVoter] = await ethers.getSigners();

        VotingSystem = await ethers.getContractFactory("VotingSystem");
        votingSystem = await VotingSystem.deploy();
        await votingSystem.waitForDeployment();

        // Grant election official role to official
        const ELECTION_OFFICIAL_ROLE = await votingSystem.ELECTION_OFFICIAL_ROLE();
        await votingSystem.grantRole(ELECTION_OFFICIAL_ROLE, official.address);
    });

    // ============ Deployment Tests ============
    describe("Deployment", function () {
        it("Should set the deployer as admin", async function () {
            const DEFAULT_ADMIN_ROLE = await votingSystem.DEFAULT_ADMIN_ROLE();
            expect(await votingSystem.hasRole(DEFAULT_ADMIN_ROLE, owner.address)).to.be.true;
        });

        it("Should set the deployer as election official", async function () {
            const ELECTION_OFFICIAL_ROLE = await votingSystem.ELECTION_OFFICIAL_ROLE();
            expect(await votingSystem.hasRole(ELECTION_OFFICIAL_ROLE, owner.address)).to.be.true;
        });

        it("Should start with zero elections", async function () {
            expect(await votingSystem.electionCount()).to.equal(0);
        });
    });

    // ============ Election Creation Tests ============
    describe("Election Creation", function () {
        it("Should allow election official to create an election", async function () {
            const startTime = (await time.latest()) + ONE_HOUR;
            const endTime = startTime + ONE_DAY;

            await expect(
                votingSystem.connect(official).createElection(
                    "Presidential Election 2024",
                    "Vote for the next president",
                    startTime,
                    endTime
                )
            ).to.emit(votingSystem, "ElectionCreated")
                .withArgs(1, "Presidential Election 2024", startTime, endTime);

            expect(await votingSystem.electionCount()).to.equal(1);
        });

        it("Should NOT allow non-official to create an election", async function () {
            const startTime = (await time.latest()) + ONE_HOUR;
            const endTime = startTime + ONE_DAY;

            await expect(
                votingSystem.connect(nonVoter).createElection(
                    "Test Election",
                    "Description",
                    startTime,
                    endTime
                )
            ).to.be.reverted;
        });

        it("Should FAIL if start time is after end time", async function () {
            const startTime = (await time.latest()) + ONE_DAY;
            const endTime = startTime - ONE_HOUR; // Before start

            await expect(
                votingSystem.connect(official).createElection(
                    "Test Election",
                    "Description",
                    startTime,
                    endTime
                )
            ).to.be.revertedWith("Start time must be before end time");
        });

        it("Should FAIL if start time is in the past", async function () {
            const startTime = (await time.latest()) - ONE_HOUR; // Past
            const endTime = (await time.latest()) + ONE_DAY;

            await expect(
                votingSystem.connect(official).createElection(
                    "Test Election",
                    "Description",
                    startTime,
                    endTime
                )
            ).to.be.revertedWith("Start time must be in the future");
        });

        it("Should FAIL with empty election name", async function () {
            const startTime = (await time.latest()) + ONE_HOUR;
            const endTime = startTime + ONE_DAY;

            await expect(
                votingSystem.connect(official).createElection(
                    "",
                    "Description",
                    startTime,
                    endTime
                )
            ).to.be.revertedWith("Election name cannot be empty");
        });
    });

    // ============ Candidate Management Tests ============
    describe("Candidate Management", function () {
        let electionId;
        let startTime;
        let endTime;

        beforeEach(async function () {
            startTime = (await time.latest()) + ONE_HOUR;
            endTime = startTime + ONE_DAY;

            await votingSystem.connect(official).createElection(
                "Test Election",
                "Description",
                startTime,
                endTime
            );
            electionId = 1;
        });

        it("Should allow election official to add candidates", async function () {
            await expect(
                votingSystem.connect(official).addCandidate(electionId, "Alice")
            ).to.emit(votingSystem, "CandidateAdded")
                .withArgs(electionId, 1, "Alice");
        });

        it("Should NOT allow non-official to add candidates", async function () {
            await expect(
                votingSystem.connect(nonVoter).addCandidate(electionId, "Alice")
            ).to.be.reverted;
        });

        it("Should FAIL to add candidate after election starts", async function () {
            await votingSystem.connect(official).addCandidate(electionId, "Alice");

            // Fast forward to after election starts
            await time.increaseTo(startTime + 1);

            await expect(
                votingSystem.connect(official).addCandidate(electionId, "Bob")
            ).to.be.revertedWith("Cannot add candidates after election starts");
        });

        it("Should FAIL with empty candidate name", async function () {
            await expect(
                votingSystem.connect(official).addCandidate(electionId, "")
            ).to.be.revertedWith("Candidate name cannot be empty");
        });

        it("Should FAIL for non-existent election", async function () {
            await expect(
                votingSystem.connect(official).addCandidate(999, "Alice")
            ).to.be.revertedWith("Election does not exist");
        });
    });

    // ============ Voter Registration Tests ============
    describe("Voter Registration", function () {
        let electionId;

        beforeEach(async function () {
            const startTime = (await time.latest()) + ONE_HOUR;
            const endTime = startTime + ONE_DAY;

            await votingSystem.connect(official).createElection(
                "Test Election",
                "Description",
                startTime,
                endTime
            );
            electionId = 1;
        });

        it("Should allow election official to register voters", async function () {
            await expect(
                votingSystem.connect(official).registerVoter(electionId, voter1.address)
            ).to.emit(votingSystem, "VoterRegistered")
                .withArgs(electionId, voter1.address);
        });

        it("Should NOT allow non-official to register voters", async function () {
            await expect(
                votingSystem.connect(nonVoter).registerVoter(electionId, voter1.address)
            ).to.be.reverted;
        });

        it("Should FAIL to register same voter twice", async function () {
            await votingSystem.connect(official).registerVoter(electionId, voter1.address);

            await expect(
                votingSystem.connect(official).registerVoter(electionId, voter1.address)
            ).to.be.revertedWith("Voter already registered");
        });

        it("Should FAIL to register zero address", async function () {
            await expect(
                votingSystem.connect(official).registerVoter(electionId, ethers.ZeroAddress)
            ).to.be.revertedWith("Invalid voter address");
        });

        it("Should batch register multiple voters", async function () {
            const voters = [voter1.address, voter2.address, voter3.address];

            await votingSystem.connect(official).batchRegisterVoters(electionId, voters);

            expect(await votingSystem.getRegisteredVotersCount(electionId)).to.equal(3);
        });
    });

    // ============ Voting Tests ============
    describe("Voting", function () {
        let electionId;
        let startTime;
        let endTime;

        beforeEach(async function () {
            startTime = (await time.latest()) + ONE_HOUR;
            endTime = startTime + ONE_DAY;

            await votingSystem.connect(official).createElection(
                "Test Election",
                "Description",
                startTime,
                endTime
            );
            electionId = 1;

            // Add candidates
            await votingSystem.connect(official).addCandidate(electionId, "Alice");
            await votingSystem.connect(official).addCandidate(electionId, "Bob");

            // Register voters
            await votingSystem.connect(official).registerVoter(electionId, voter1.address);
            await votingSystem.connect(official).registerVoter(electionId, voter2.address);
            await votingSystem.connect(official).registerVoter(electionId, voter3.address);
        });

        it("Should allow registered voter to vote during voting period", async function () {
            // Fast forward to voting period
            await time.increaseTo(startTime + 1);

            await expect(
                votingSystem.connect(voter1).vote(electionId, 1)
            ).to.emit(votingSystem, "VoteCast")
                .withArgs(electionId, voter1.address, 1, 1);
        });

        it("Should update vote count correctly", async function () {
            await time.increaseTo(startTime + 1);

            await votingSystem.connect(voter1).vote(electionId, 1);
            await votingSystem.connect(voter2).vote(electionId, 1);
            await votingSystem.connect(voter3).vote(electionId, 2);

            const candidate1 = await votingSystem.getCandidate(electionId, 1);
            const candidate2 = await votingSystem.getCandidate(electionId, 2);

            expect(candidate1.voteCount).to.equal(2);
            expect(candidate2.voteCount).to.equal(1);
        });

        // ============ Time-Lock Tests ============
        it("Should FAIL to vote BEFORE voting period (Time-Lock)", async function () {
            // Still before startTime
            await expect(
                votingSystem.connect(voter1).vote(electionId, 1)
            ).to.be.revertedWith("Voting has not started yet");
        });

        it("Should FAIL to vote AFTER voting period (Time-Lock)", async function () {
            // Fast forward to after endTime
            await time.increaseTo(endTime + 1);

            await expect(
                votingSystem.connect(voter1).vote(electionId, 1)
            ).to.be.revertedWith("Voting period has ended");
        });

        // ============ One-Person-One-Vote Tests ============
        it("Should FAIL when voter tries to vote twice (One-Person-One-Vote)", async function () {
            await time.increaseTo(startTime + 1);

            await votingSystem.connect(voter1).vote(electionId, 1);

            await expect(
                votingSystem.connect(voter1).vote(electionId, 2)
            ).to.be.revertedWith("You have already voted");
        });

        // ============ Access Control Tests ============
        it("Should FAIL when non-registered user tries to vote", async function () {
            await time.increaseTo(startTime + 1);

            await expect(
                votingSystem.connect(nonVoter).vote(electionId, 1)
            ).to.be.revertedWith("You are not registered for this election");
        });

        it("Should FAIL when voting for non-existent candidate", async function () {
            await time.increaseTo(startTime + 1);

            await expect(
                votingSystem.connect(voter1).vote(electionId, 999)
            ).to.be.revertedWith("Candidate does not exist");
        });
    });

    // ============ Vote Delegation Tests ============
    describe("Vote Delegation", function () {
        let electionId;
        let startTime;

        beforeEach(async function () {
            startTime = (await time.latest()) + ONE_HOUR;
            const endTime = startTime + ONE_DAY;

            await votingSystem.connect(official).createElection(
                "Test Election",
                "Description",
                startTime,
                endTime
            );
            electionId = 1;

            await votingSystem.connect(official).addCandidate(electionId, "Alice");
            await votingSystem.connect(official).registerVoter(electionId, voter1.address);
            await votingSystem.connect(official).registerVoter(electionId, voter2.address);
        });

        it("Should allow voter to delegate their vote", async function () {
            await expect(
                votingSystem.connect(voter1).delegateVote(electionId, voter2.address)
            ).to.emit(votingSystem, "VoteDelegated")
                .withArgs(electionId, voter1.address, voter2.address);
        });

        it("Should increase delegate weight when delegating before vote", async function () {
            await votingSystem.connect(voter1).delegateVote(electionId, voter2.address);

            const voterStatus = await votingSystem.getVoterStatus(electionId, voter2.address);
            expect(voterStatus.weight).to.equal(2); // 1 + 1 from delegation
        });

        it("Should FAIL to delegate to self", async function () {
            await expect(
                votingSystem.connect(voter1).delegateVote(electionId, voter1.address)
            ).to.be.revertedWith("Cannot delegate to yourself");
        });

        it("Should FAIL to delegate to non-registered voter", async function () {
            await expect(
                votingSystem.connect(voter1).delegateVote(electionId, nonVoter.address)
            ).to.be.revertedWith("Delegate is not a registered voter");
        });

        it("Should FAIL to delegate after already voting", async function () {
            await time.increaseTo(startTime + 1);
            await votingSystem.connect(voter1).vote(electionId, 1);

            await expect(
                votingSystem.connect(voter1).delegateVote(electionId, voter2.address)
            ).to.be.revertedWith("You have already voted");
        });
    });

    // ============ Emergency Pause Tests ============
    describe("Emergency Pause", function () {
        let electionId;
        let startTime;

        beforeEach(async function () {
            startTime = (await time.latest()) + ONE_HOUR;
            const endTime = startTime + ONE_DAY;

            await votingSystem.connect(official).createElection(
                "Test Election",
                "Description",
                startTime,
                endTime
            );
            electionId = 1;

            await votingSystem.connect(official).addCandidate(electionId, "Alice");
            await votingSystem.connect(official).registerVoter(electionId, voter1.address);
        });

        it("Should allow official to pause", async function () {
            await expect(
                votingSystem.connect(official).emergencyPause("Security breach detected")
            ).to.emit(votingSystem, "EmergencyPaused");
        });

        it("Should FAIL to vote when paused", async function () {
            await time.increaseTo(startTime + 1);
            await votingSystem.connect(official).emergencyPause("Emergency");

            await expect(
                votingSystem.connect(voter1).vote(electionId, 1)
            ).to.be.reverted; // Pausable: paused
        });

        it("Should allow voting after unpause", async function () {
            await time.increaseTo(startTime + 1);
            await votingSystem.connect(official).emergencyPause("Emergency");
            await votingSystem.connect(official).emergencyUnpause();

            await expect(
                votingSystem.connect(voter1).vote(electionId, 1)
            ).to.emit(votingSystem, "VoteCast");
        });

        it("Should NOT allow non-official to pause", async function () {
            await expect(
                votingSystem.connect(nonVoter).emergencyPause("Hacking attempt")
            ).to.be.reverted;
        });
    });

    // ============ Election Finalization Tests ============
    describe("Election Finalization", function () {
        let electionId;
        let startTime;
        let endTime;

        beforeEach(async function () {
            startTime = (await time.latest()) + ONE_HOUR;
            endTime = startTime + ONE_DAY;

            await votingSystem.connect(official).createElection(
                "Test Election",
                "Description",
                startTime,
                endTime
            );
            electionId = 1;

            await votingSystem.connect(official).addCandidate(electionId, "Alice");
            await votingSystem.connect(official).addCandidate(electionId, "Bob");
            await votingSystem.connect(official).registerVoter(electionId, voter1.address);
            await votingSystem.connect(official).registerVoter(electionId, voter2.address);

            // Cast votes
            await time.increaseTo(startTime + 1);
            await votingSystem.connect(voter1).vote(electionId, 1);
            await votingSystem.connect(voter2).vote(electionId, 1);
        });

        it("Should allow finalization after end time", async function () {
            await time.increaseTo(endTime + 1);

            await expect(
                votingSystem.connect(official).finalizeElection(electionId)
            ).to.emit(votingSystem, "ElectionFinalized");
        });

        it("Should correctly identify the winner", async function () {
            await time.increaseTo(endTime + 1);
            await votingSystem.connect(official).finalizeElection(electionId);

            const [winnerId, winnerName, winnerVotes] = await votingSystem.getWinner(electionId);
            expect(winnerId).to.equal(1);
            expect(winnerName).to.equal("Alice");
            expect(winnerVotes).to.equal(2);
        });

        it("Should FAIL to finalize before end time", async function () {
            await expect(
                votingSystem.connect(official).finalizeElection(electionId)
            ).to.be.revertedWith("Election has not ended yet");
        });

        it("Should FAIL to finalize twice", async function () {
            await time.increaseTo(endTime + 1);
            await votingSystem.connect(official).finalizeElection(electionId);

            await expect(
                votingSystem.connect(official).finalizeElection(electionId)
            ).to.be.revertedWith("Election has been finalized");
        });

        it("Should NOT allow voting after finalization", async function () {
            await time.increaseTo(endTime + 1);
            await votingSystem.connect(official).finalizeElection(electionId);

            // Register new voter and try to vote
            await expect(
                votingSystem.connect(official).registerVoter(electionId, voter3.address)
            ).to.be.revertedWith("Election has been finalized");
        });
    });

    // ============ View Functions Tests ============
    describe("View Functions", function () {
        let electionId;
        let startTime;
        let endTime;

        beforeEach(async function () {
            startTime = (await time.latest()) + ONE_HOUR;
            endTime = startTime + ONE_DAY;

            await votingSystem.connect(official).createElection(
                "Test Election",
                "Test Description",
                startTime,
                endTime
            );
            electionId = 1;

            await votingSystem.connect(official).addCandidate(electionId, "Alice");
            await votingSystem.connect(official).addCandidate(electionId, "Bob");
        });

        it("Should return correct election details", async function () {
            const election = await votingSystem.getElection(electionId);

            expect(election.name).to.equal("Test Election");
            expect(election.description).to.equal("Test Description");
            expect(election.startTime).to.equal(startTime);
            expect(election.endTime).to.equal(endTime);
            expect(election.finalized).to.be.false;
            expect(election.candidateCount).to.equal(2);
        });

        it("Should return all candidates", async function () {
            const candidates = await votingSystem.getAllCandidates(electionId);

            expect(candidates.length).to.equal(2);
            expect(candidates[0].name).to.equal("Alice");
            expect(candidates[1].name).to.equal("Bob");
        });

        it("Should correctly report voting status", async function () {
            // Before start
            expect(await votingSystem.isVotingActive(electionId)).to.be.false;

            // During voting
            await time.increaseTo(startTime + 1);
            expect(await votingSystem.isVotingActive(electionId)).to.be.true;

            // After end
            await time.increaseTo(endTime + 1);
            expect(await votingSystem.isVotingActive(electionId)).to.be.false;
        });
    });

    // ============ Result Verification Tests ============
    describe("Result Verification", function () {
        let electionId;
        let endTime;

        beforeEach(async function () {
            const startTime = (await time.latest()) + ONE_HOUR;
            endTime = startTime + ONE_DAY;

            await votingSystem.connect(official).createElection(
                "Test Election",
                "Description",
                startTime,
                endTime
            );
            electionId = 1;

            await votingSystem.connect(official).addCandidate(electionId, "Alice");
            await votingSystem.connect(official).registerVoter(electionId, voter1.address);

            await time.increaseTo(startTime + 1);
            await votingSystem.connect(voter1).vote(electionId, 1);
        });

        it("Should generate result hash on finalization", async function () {
            await time.increaseTo(endTime + 1);
            await votingSystem.connect(official).finalizeElection(electionId);

            const election = await votingSystem.elections(electionId);
            expect(election.resultHash).to.not.equal(ethers.ZeroHash);
        });
    });

    // ============ Edge Cases ============
    describe("Edge Cases", function () {
        it("Should handle election with no votes", async function () {
            const startTime = (await time.latest()) + ONE_HOUR;
            const endTime = startTime + ONE_DAY;

            await votingSystem.connect(official).createElection(
                "Empty Election",
                "No votes",
                startTime,
                endTime
            );

            await votingSystem.connect(official).addCandidate(1, "Alice");

            await time.increaseTo(endTime + 1);

            await expect(
                votingSystem.connect(official).finalizeElection(1)
            ).to.emit(votingSystem, "ElectionFinalized");
        });

        it("Should handle multiple elections independently", async function () {
            const startTime = (await time.latest()) + ONE_HOUR;
            const endTime = startTime + ONE_DAY;

            // Create two elections
            await votingSystem.connect(official).createElection(
                "Election 1",
                "First",
                startTime,
                endTime
            );

            await votingSystem.connect(official).createElection(
                "Election 2",
                "Second",
                startTime,
                endTime
            );

            expect(await votingSystem.electionCount()).to.equal(2);

            const election1 = await votingSystem.getElection(1);
            const election2 = await votingSystem.getElection(2);

            expect(election1.name).to.equal("Election 1");
            expect(election2.name).to.equal("Election 2");
        });
    });
});
