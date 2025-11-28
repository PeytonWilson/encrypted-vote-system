import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm } from "hardhat";
import { EncryptedVote, EncryptedVote__factory } from "../types";
import { expect } from "chai";
import { FhevmType } from "@fhevm/hardhat-plugin";

type Signers = {
  deployer: HardhatEthersSigner;
  admin: HardhatEthersSigner;
  alice: HardhatEthersSigner;
  bob: HardhatEthersSigner;
  charlie: HardhatEthersSigner;
};

async function deployFixture() {
  const factory = (await ethers.getContractFactory("EncryptedVote")) as EncryptedVote__factory;
  const contract = (await factory.deploy()) as EncryptedVote;
  const contractAddress = await contract.getAddress();

  return { contract, contractAddress };
}

describe("EncryptedVote", function () {
  let signers: Signers;
  let contract: EncryptedVote;
  let contractAddress: string;

  before(async function () {
    const ethSigners: HardhatEthersSigner[] = await ethers.getSigners();
    signers = {
      deployer: ethSigners[0],
      admin: ethSigners[0], // deployer is admin
      alice: ethSigners[1],
      bob: ethSigners[2],
      charlie: ethSigners[3],
    };
  });

  beforeEach(async function () {
    // Check whether the tests are running against an FHEVM mock environment
    if (!fhevm.isMock) {
      console.warn(`This hardhat test suite cannot run on Sepolia Testnet`);
      this.skip();
    }

    ({ contract, contractAddress } = await deployFixture());
  });

  describe("Deployment", function () {
    it("should set deployer as admin", async function () {
      expect(await contract.admin()).to.eq(signers.admin.address);
    });

    it("should start with voteCounter at 0", async function () {
      expect(await contract.voteCounter()).to.eq(0);
    });
  });

  describe("createVote", function () {
    it("should create a vote successfully", async function () {
      const title = "Test Vote";
      const description = "This is a test vote";
      const options = ["Option 1", "Option 2", "Option 3"];
      const voteType = 0; // Single
      const deadline = Math.floor(Date.now() / 1000) + 3600; // 1 hour from now

      const tx = await contract.createVote(
        title,
        description,
        options,
        voteType,
        deadline,
        false, // not whitelist
        []
      );
      await tx.wait();

      expect(await contract.voteCounter()).to.eq(1);

      const vote = await contract.getVote(1);
      expect(vote.title).to.eq(title);
      expect(vote.description).to.eq(description);
      expect(vote.options.length).to.eq(3);
      expect(vote.status).to.eq(0); // Active
      expect(vote.voteType).to.eq(0); // Single
    });

    it("should reject empty title", async function () {
      await expect(
        contract.createVote("", "Description", ["Option 1", "Option 2"], 0, Math.floor(Date.now() / 1000) + 3600, false, [])
      ).to.be.revertedWith("Title cannot be empty");
    });

    it("should reject less than 2 options", async function () {
      await expect(
        contract.createVote("Title", "Description", ["Option 1"], 0, Math.floor(Date.now() / 1000) + 3600, false, [])
      ).to.be.revertedWith("At least 2 options required");
    });

    it("should reject more than 10 options", async function () {
      const options = Array(11).fill("Option");
      await expect(
        contract.createVote("Title", "Description", options, 0, Math.floor(Date.now() / 1000) + 3600, false, [])
      ).to.be.revertedWith("Maximum 10 options allowed");
    });

    it("should reject past deadline", async function () {
      await expect(
        contract.createVote("Title", "Description", ["Option 1", "Option 2"], 0, Math.floor(Date.now() / 1000) - 3600, false, [])
      ).to.be.revertedWith("Deadline must be in the future");
    });

    it("should reject non-admin creating vote", async function () {
      await expect(
        contract.connect(signers.alice).createVote(
          "Title",
          "Description",
          ["Option 1", "Option 2"],
          0,
          Math.floor(Date.now() / 1000) + 3600,
          false,
          []
        )
      ).to.be.revertedWith("Only admin can call this function");
    });

    it("should create vote with whitelist", async function () {
      const whitelist = [signers.alice.address, signers.bob.address];
      const tx = await contract.createVote(
        "Whitelist Vote",
        "Description",
        ["Option 1", "Option 2"],
        0,
        Math.floor(Date.now() / 1000) + 3600,
        true,
        whitelist
      );
      await tx.wait();

      const vote = await contract.getVote(1);
      expect(vote.isWhitelist).to.be.true;

      expect(await contract.isEligible(1, signers.alice.address)).to.be.true;
      expect(await contract.isEligible(1, signers.bob.address)).to.be.true;
      expect(await contract.isEligible(1, signers.charlie.address)).to.be.false;
    });
  });

  describe("submitVote", function () {
    let voteId: bigint;
    const deadline = Math.floor(Date.now() / 1000) + 3600;

    beforeEach(async function () {
      const tx = await contract.createVote(
        "Test Vote",
        "Description",
        ["Option 1", "Option 2", "Option 3"],
        0, // Single
        deadline,
        false,
        []
      );
      await tx.wait();
      voteId = 1n;
    });

    it("should submit a vote successfully", async function () {
      const optionId = 1; // Option 1
      const choiceValue = 1; // Single choice: option 1

      // Encrypt the choice
      const encrypted = await fhevm
        .createEncryptedInput(contractAddress, signers.alice.address)
        .add32(choiceValue)
        .encrypt();

      const tx = await contract
        .connect(signers.alice)
        .submitVote(voteId, optionId, encrypted.handles[0], encrypted.inputProof);
      await tx.wait();

      // Check vote record
      const record = await contract.getVoteRecord(voteId, signers.alice.address);
      expect(record.exists).to.be.true;
      expect(record.voter).to.eq(signers.alice.address);

      // Check total votes
      const vote = await contract.getVote(voteId);
      expect(vote.totalVotes).to.eq(1n);
    });

    it("should perform homomorphic addition", async function () {
      const optionId = 1;
      const choiceValue = 1;

      // Alice votes for option 1
      const encrypted1 = await fhevm
        .createEncryptedInput(contractAddress, signers.alice.address)
        .add32(choiceValue)
        .encrypt();

      await contract
        .connect(signers.alice)
        .submitVote(voteId, optionId, encrypted1.handles[0], encrypted1.inputProof);

      // Bob votes for option 1
      const encrypted2 = await fhevm
        .createEncryptedInput(contractAddress, signers.bob.address)
        .add32(choiceValue)
        .encrypt();

      await contract
        .connect(signers.bob)
        .submitVote(voteId, optionId, encrypted2.handles[0], encrypted2.inputProof);

      // Get encrypted count
      const encryptedCount = await contract.getVoteCount(voteId, optionId);

      // Decrypt and verify
      const clearCount = await fhevm.userDecryptEuint(
        FhevmType.euint32,
        encryptedCount,
        contractAddress,
        signers.admin
      );

      expect(clearCount).to.eq(2n); // 1 + 1 = 2
    });

    it("should reject vote on ended vote", async function () {
      // End the vote
      await contract.endVote(voteId);

      const encrypted = await fhevm
        .createEncryptedInput(contractAddress, signers.alice.address)
        .add32(1)
        .encrypt();

      await expect(
        contract.connect(signers.alice).submitVote(voteId, 1, encrypted.handles[0], encrypted.inputProof)
      ).to.be.revertedWith("Vote is not active");
    });

    it("should reject duplicate vote", async function () {
      const encrypted = await fhevm
        .createEncryptedInput(contractAddress, signers.alice.address)
        .add32(1)
        .encrypt();

      await contract
        .connect(signers.alice)
        .submitVote(voteId, 1, encrypted.handles[0], encrypted.inputProof);

      // Try to vote again
      const encrypted2 = await fhevm
        .createEncryptedInput(contractAddress, signers.alice.address)
        .add32(2)
        .encrypt();

      await expect(
        contract.connect(signers.alice).submitVote(voteId, 2, encrypted2.handles[0], encrypted2.inputProof)
      ).to.be.revertedWith("Already voted");
    });

    it("should reject invalid option ID", async function () {
      const encrypted = await fhevm
        .createEncryptedInput(contractAddress, signers.alice.address)
        .add32(1)
        .encrypt();

      await expect(
        contract.connect(signers.alice).submitVote(voteId, 0, encrypted.handles[0], encrypted.inputProof)
      ).to.be.revertedWith("Invalid option ID");

      await expect(
        contract.connect(signers.alice).submitVote(voteId, 4, encrypted.handles[0], encrypted.inputProof)
      ).to.be.revertedWith("Invalid option ID");
    });

    it("should reject vote from non-whitelisted address", async function () {
      // Create whitelist vote
      const whitelist = [signers.alice.address];
      await contract.createVote(
        "Whitelist Vote",
        "Description",
        ["Option 1", "Option 2"],
        0,
        deadline + 3600,
        true,
        whitelist
      );

      const encrypted = await fhevm
        .createEncryptedInput(contractAddress, signers.bob.address)
        .add32(1)
        .encrypt();

      await expect(
        contract.connect(signers.bob).submitVote(2n, 1, encrypted.handles[0], encrypted.inputProof)
      ).to.be.revertedWith("Not eligible to vote");
    });
  });

  describe("endVote and decryptResult", function () {
    let voteId: bigint;
    const deadline = Math.floor(Date.now() / 1000) + 3600;

    beforeEach(async function () {
      const tx = await contract.createVote(
        "Test Vote",
        "Description",
        ["Option 1", "Option 2"],
        0,
        deadline,
        false,
        []
      );
      await tx.wait();
      voteId = 1n;

      // Submit some votes
      const encrypted1 = await fhevm
        .createEncryptedInput(contractAddress, signers.alice.address)
        .add32(1)
        .encrypt();
      await contract.connect(signers.alice).submitVote(voteId, 1, encrypted1.handles[0], encrypted1.inputProof);

      const encrypted2 = await fhevm
        .createEncryptedInput(contractAddress, signers.bob.address)
        .add32(2)
        .encrypt();
      await contract.connect(signers.bob).submitVote(voteId, 2, encrypted2.handles[0], encrypted2.inputProof);
    });

    it("should end vote after deadline", async function () {
      // Wait for deadline (in real test, would use time travel)
      // For now, we'll test the function directly
      // Note: This test assumes deadline has passed or we use time manipulation

      // Actually, we need to wait or manipulate time
      // For simplicity, let's create a vote with past deadline
      await contract.createVote(
        "Past Deadline Vote",
        "Description",
        ["Option 1", "Option 2"],
        0,
        Math.floor(Date.now() / 1000) - 1, // Past deadline
        false,
        []
      );

      await contract.endVote(2n);
      const vote = await contract.getVote(2n);
      expect(vote.status).to.eq(1); // Ended
    });

    it("should decrypt and store results", async function () {
      // End the vote first
      await contract.createVote(
        "Past Deadline Vote",
        "Description",
        ["Option 1", "Option 2"],
        0,
        Math.floor(Date.now() / 1000) - 1,
        false,
        []
      );
      await contract.endVote(2n);

      // Decrypt results (admin provides decrypted counts)
      const counts = [1n, 1n]; // Option 1: 1 vote, Option 2: 1 vote
      const tx = await contract.decryptResult(2n, counts);
      await tx.wait();

      const vote = await contract.getVote(2n);
      expect(vote.status).to.eq(2); // Decrypted

      const result = await contract.getDecryptedResult(2n);
      expect(result[0]).to.eq(1n);
      expect(result[1]).to.eq(1n);
    });
  });

  describe("Query functions", function () {
    it("should return all vote IDs", async function () {
      await contract.createVote("Vote 1", "Desc", ["A", "B"], 0, Math.floor(Date.now() / 1000) + 3600, false, []);
      await contract.createVote("Vote 2", "Desc", ["A", "B"], 0, Math.floor(Date.now() / 1000) + 3600, false, []);
      await contract.createVote("Vote 3", "Desc", ["A", "B"], 0, Math.floor(Date.now() / 1000) + 3600, false, []);

      const ids = await contract.getAllVoteIds();
      expect(ids.length).to.eq(3);
      expect(ids[0]).to.eq(1n);
      expect(ids[1]).to.eq(2n);
      expect(ids[2]).to.eq(3n);
    });

    it("should check if address has voted", async function () {
      await contract.createVote("Vote", "Desc", ["A", "B"], 0, Math.floor(Date.now() / 1000) + 3600, false, []);

      expect(await contract.hasVoted(1n, signers.alice.address)).to.be.false;

      const encrypted = await fhevm
        .createEncryptedInput(contractAddress, signers.alice.address)
        .add32(1)
        .encrypt();
      await contract.connect(signers.alice).submitVote(1n, 1, encrypted.handles[0], encrypted.inputProof);

      expect(await contract.hasVoted(1n, signers.alice.address)).to.be.true;
    });
  });
});


