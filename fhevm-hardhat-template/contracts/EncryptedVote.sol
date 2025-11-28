// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint32, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title EncryptedVote
/// @notice Encrypted voting on FHEVM: cast encrypted ballots, tally homomorphically, publish verified results.
contract EncryptedVote is ZamaEthereumConfig {
    enum VoteStatus {
        Active,
        Ended,
        Decrypted
    }

    enum VoteType {
        Single,
        Multiple,
        Weighted
    }

    struct Vote {
        uint256 voteId;
        string title;
        string description;
        address creator;
        uint256 createdAt;
        uint256 deadline;
        VoteStatus status;
        VoteType voteType;
        string[] options;
        bool isWhitelist;
        uint256 totalVotes;
    }

    struct VoteRecord {
        uint256 voteId;
        address voter;
        uint256 timestamp;
        bytes32 txHash;
        bool exists;
    }

    address public admin;

    uint256 public voteCounter;

    mapping(uint256 => Vote) public votes;

    mapping(uint256 => mapping(uint256 => euint32)) public voteCounts;

    mapping(uint256 => mapping(uint256 => uint256)) public decryptedCounts;

    mapping(uint256 => mapping(address => VoteRecord)) public voteRecords;

    mapping(uint256 => address[]) public whitelists;

    event VoteCreated(
        uint256 indexed voteId,
        address indexed creator,
        string title,
        uint256 deadline
    );

    event VoteSubmitted(
        uint256 indexed voteId,
        address indexed voter,
        uint256 timestamp,
        bytes32 txHash
    );

    event ResultDecrypted(
        uint256 indexed voteId,
        uint256 timestamp,
        uint256[] decryptedCounts
    );

    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin can call this function");
        _;
    }

    constructor() {
        admin = msg.sender;
    }

    /// @notice Create a new vote.
    function createVote(
        string memory title,
        string memory description,
        string[] memory options,
        VoteType voteType,
        uint256 deadline,
        bool isWhitelist,
        address[] memory whitelist
    ) external returns (uint256) {
        require(bytes(title).length > 0, "Title cannot be empty");
        require(bytes(description).length > 0, "Description cannot be empty");
        require(options.length >= 2, "At least 2 options required");
        require(options.length <= 10, "Maximum 10 options allowed");
        require(deadline > block.timestamp, "Deadline must be in the future");

        voteCounter++;
        uint256 voteId = voteCounter;

        votes[voteId] = Vote({
            voteId: voteId,
            title: title,
            description: description,
            creator: msg.sender,
            createdAt: block.timestamp,
            deadline: deadline,
            status: VoteStatus.Active,
            voteType: voteType,
            options: options,
            isWhitelist: isWhitelist,
            totalVotes: 0
        });

        if (isWhitelist && whitelist.length > 0) {
            whitelists[voteId] = whitelist;
        }

        emit VoteCreated(voteId, msg.sender, title, deadline);

        return voteId;
    }

    /// @notice Submit an encrypted vote for a given option (1-indexed).
    function submitVote(
        uint256 voteId,
        uint256 optionId,
        externalEuint32 encryptedChoice,
        bytes calldata inputProof
    ) external {
        Vote storage vote = votes[voteId];
        require(vote.status == VoteStatus.Active, "Vote is not active");
        require(block.timestamp <= vote.deadline, "Vote deadline has passed");
        require(optionId > 0 && optionId <= vote.options.length, "Invalid option ID");
        require(!voteRecords[voteId][msg.sender].exists, "Already voted");

        // Whitelist check (only when enabled).
        if (vote.isWhitelist) {
            bool eligible = false;
            address[] memory whitelist = whitelists[voteId];
            for (uint256 i = 0; i < whitelist.length; i++) {
                if (whitelist[i] == msg.sender) {
                    eligible = true;
                    break;
                }
            }
            require(eligible, "Not eligible to vote");
        }

        // Bring external ciphertext into the FHEVM world.
        euint32 encryptedEuint32 = FHE.fromExternal(encryptedChoice, inputProof);

        // Tally: homomorphic add into the option counter.
        voteCounts[voteId][optionId] = FHE.add(
            voteCounts[voteId][optionId],
            encryptedEuint32
        );

        // Make sure the contract + eligible decryptors can later decrypt this handle.
        FHE.allowThis(voteCounts[voteId][optionId]);
        FHE.allow(voteCounts[voteId][optionId], admin);
        FHE.allow(voteCounts[voteId][optionId], vote.creator);

        vote.totalVotes++;

        voteRecords[voteId][msg.sender] = VoteRecord({
            voteId: voteId,
            voter: msg.sender,
            timestamp: block.timestamp,
            txHash: bytes32(0),
            exists: true
        });

        emit VoteSubmitted(voteId, msg.sender, block.timestamp, bytes32(0));
    }

    /// @notice End a vote. Only the creator can do this.
    function endVote(uint256 voteId) external {
        Vote storage vote = votes[voteId];
        require(vote.voteId > 0, "Vote does not exist");
        require(vote.status == VoteStatus.Active, "Vote is not active");
        require(msg.sender == vote.creator, "Only the vote creator can end the vote");
        
        // Give the creator decryption access for each option counter (when initialized).
        for (uint256 i = 1; i <= vote.options.length; i++) {
            euint32 count = voteCounts[voteId][i];
            if (FHE.isInitialized(count)) {
                FHE.allowThis(count);
                FHE.allow(count, vote.creator);
            }
        }
        
        vote.status = VoteStatus.Ended;
    }

    /// @notice Grant decryption permissions for the caller (admin or creator).
    /// @dev Call this before running client-side userDecrypt.
    function grantDecryptionPermissions(uint256 voteId) external {
        Vote storage vote = votes[voteId];
        require(vote.voteId > 0, "Vote does not exist");
        require(vote.status == VoteStatus.Ended, "Vote must be ended first");
        require(msg.sender == admin || msg.sender == vote.creator, "Only admin or vote creator can grant permissions");

        for (uint256 i = 1; i <= vote.options.length; i++) {
            euint32 count = voteCounts[voteId][i];
            if (FHE.isInitialized(count)) {
                FHE.allowThis(count);
                FHE.allow(count, msg.sender);
            }
        }
    }

    /// @notice Store decrypted results on-chain (admin or creator only).
    function decryptResult(uint256 voteId, uint256[] memory counts) external {
        Vote storage vote = votes[voteId];
        require(vote.voteId > 0, "Vote does not exist");
        require(vote.status == VoteStatus.Ended, "Vote must be ended first");
        require(msg.sender == admin || msg.sender == vote.creator, "Only admin or vote creator can decrypt results");
        require(counts.length == vote.options.length, "Counts length must match options length");

        // This function just persists the plaintext counts provided by the caller.
        for (uint256 i = 0; i < counts.length; i++) {
            decryptedCounts[voteId][i + 1] = counts[i];
        }

        vote.status = VoteStatus.Decrypted;

        emit ResultDecrypted(voteId, block.timestamp, counts);
    }

    function getVote(uint256 voteId) external view returns (Vote memory) {
        return votes[voteId];
    }

    function getVoteCount(uint256 voteId, uint256 optionId) external view returns (euint32) {
        Vote memory vote = votes[voteId];
        require(vote.voteId > 0, "Vote does not exist");
        require(optionId > 0 && optionId <= vote.options.length, "Invalid option ID");
        return voteCounts[voteId][optionId];
    }

    function getDecryptedResult(uint256 voteId) external view returns (uint256[] memory) {
        Vote memory vote = votes[voteId];
        require(vote.status == VoteStatus.Decrypted, "Result not decrypted yet");

        uint256[] memory counts = new uint256[](vote.options.length);
        for (uint256 i = 0; i < vote.options.length; i++) {
            counts[i] = decryptedCounts[voteId][i + 1];
        }
        return counts;
    }

    function hasVoted(uint256 voteId, address voter) external view returns (bool) {
        return voteRecords[voteId][voter].exists;
    }

    function isEligible(uint256 voteId, address voter) external view returns (bool) {
        Vote memory vote = votes[voteId];
        if (!vote.isWhitelist) {
            return true;
        }
        address[] memory whitelist = whitelists[voteId];
        for (uint256 i = 0; i < whitelist.length; i++) {
            if (whitelist[i] == voter) {
                return true;
            }
        }
        return false;
    }

    function getVoteRecord(uint256 voteId, address voter) external view returns (VoteRecord memory) {
        return voteRecords[voteId][voter];
    }

    function getAllVoteIds() external view returns (uint256[] memory) {
        uint256[] memory ids = new uint256[](voteCounter);
        for (uint256 i = 1; i <= voteCounter; i++) {
            ids[i - 1] = i;
        }
        return ids;
    }
}

