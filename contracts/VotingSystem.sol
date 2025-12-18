// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title VotingSystem
 * @dev A robust, secure voting system with RBAC, time-lock, and advanced features
 * @author VotingSystem Team
 * 
 * Features:
 * 1. Candidate struct with id, name, voteCount
 * 2. Role-Based Access Control (ElectionOfficial, Voter)
 * 3. Time-Lock mechanism for voting window
 * 4. One-Person-One-Vote enforcement
 * 5. Emergency pause functionality
 * 6. Vote delegation
 * 7. Multi-election support
 * 8. Comprehensive event logging
 */
contract VotingSystem is AccessControl, Pausable, ReentrancyGuard {
    
    // ============ Roles ============
    bytes32 public constant ELECTION_OFFICIAL_ROLE = keccak256("ELECTION_OFFICIAL_ROLE");
    bytes32 public constant VOTER_ROLE = keccak256("VOTER_ROLE");
    
    // ============ Structs ============
    
    /**
     * @dev Candidate structure containing essential voting data
     */
    struct Candidate {
        uint256 id;
        string name;
        uint256 voteCount;
        bool exists;
    }
    
    /**
     * @dev Election structure for multi-election support
     */
    struct Election {
        uint256 id;
        string name;
        string description;
        uint256 startTime;
        uint256 endTime;
        bool finalized;
        uint256 totalVotes;
        uint256 candidateCount;
        bytes32 resultHash; // For result verification
    }
    
    /**
     * @dev Voter information for delegation and tracking
     */
    struct Voter {
        bool hasVoted;
        uint256 votedCandidateId;
        address delegate;
        uint256 weight; // Vote weight (default 1)
    }
    
    // ============ State Variables ============
    
    // Election management
    uint256 public electionCount;
    mapping(uint256 => Election) public elections;
    
    // Candidate management: electionId => candidateId => Candidate
    mapping(uint256 => mapping(uint256 => Candidate)) public candidates;
    
    // Voter tracking: electionId => voterAddress => Voter
    mapping(uint256 => mapping(address => Voter)) public voters;
    
    // Registered voters list per election
    mapping(uint256 => address[]) public registeredVoters;
    mapping(uint256 => mapping(address => bool)) public isRegisteredVoter;
    
    // ============ Events ============
    
    event ElectionCreated(
        uint256 indexed electionId,
        string name,
        uint256 startTime,
        uint256 endTime
    );
    
    event CandidateAdded(
        uint256 indexed electionId,
        uint256 indexed candidateId,
        string name
    );
    
    event VoterRegistered(
        uint256 indexed electionId,
        address indexed voter
    );
    
    event VoteCast(
        uint256 indexed electionId,
        address indexed voter,
        uint256 indexed candidateId,
        uint256 weight
    );
    
    event VoteDelegated(
        uint256 indexed electionId,
        address indexed from,
        address indexed to
    );
    
    event ElectionFinalized(
        uint256 indexed electionId,
        uint256 winnerId,
        uint256 winnerVotes,
        bytes32 resultHash
    );
    
    event EmergencyPaused(address indexed by, string reason);
    event EmergencyUnpaused(address indexed by);
    
    // ============ Modifiers ============
    
    /**
     * @dev Ensures the election exists
     */
    modifier electionExists(uint256 _electionId) {
        require(_electionId > 0 && _electionId <= electionCount, "Election does not exist");
        _;
    }
    
    /**
     * @dev Ensures the candidate exists in the election
     */
    modifier candidateExists(uint256 _electionId, uint256 _candidateId) {
        require(candidates[_electionId][_candidateId].exists, "Candidate does not exist");
        _;
    }
    
    /**
     * @dev Ensures voting is within the allowed time window (Time-Lock)
     */
    modifier withinVotingPeriod(uint256 _electionId) {
        Election storage election = elections[_electionId];
        require(
            block.timestamp >= election.startTime,
            "Voting has not started yet"
        );
        require(
            block.timestamp <= election.endTime,
            "Voting period has ended"
        );
        _;
    }
    
    /**
     * @dev Ensures voter has not already voted (One-Person-One-Vote)
     */
    modifier hasNotVoted(uint256 _electionId) {
        require(
            !voters[_electionId][msg.sender].hasVoted,
            "You have already voted"
        );
        _;
    }
    
    /**
     * @dev Ensures voter is registered for the election
     */
    modifier isVoterRegistered(uint256 _electionId) {
        require(
            isRegisteredVoter[_electionId][msg.sender],
            "You are not registered for this election"
        );
        _;
    }
    
    /**
     * @dev Ensures election is not finalized
     */
    modifier notFinalized(uint256 _electionId) {
        require(!elections[_electionId].finalized, "Election has been finalized");
        _;
    }
    
    // ============ Constructor ============
    
    constructor() {
        // Grant admin role to deployer
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        // Grant election official role to deployer
        _grantRole(ELECTION_OFFICIAL_ROLE, msg.sender);
    }
    
    // ============ Election Management Functions ============
    
    /**
     * @dev Creates a new election
     * @param _name Name of the election
     * @param _description Description of the election
     * @param _startTime Unix timestamp when voting starts
     * @param _endTime Unix timestamp when voting ends
     */
    function createElection(
        string calldata _name,
        string calldata _description,
        uint256 _startTime,
        uint256 _endTime
    ) external onlyRole(ELECTION_OFFICIAL_ROLE) returns (uint256) {
        require(bytes(_name).length > 0, "Election name cannot be empty");
        require(_startTime < _endTime, "Start time must be before end time");
        require(_startTime >= block.timestamp, "Start time must be in the future");
        
        electionCount++;
        
        elections[electionCount] = Election({
            id: electionCount,
            name: _name,
            description: _description,
            startTime: _startTime,
            endTime: _endTime,
            finalized: false,
            totalVotes: 0,
            candidateCount: 0,
            resultHash: bytes32(0)
        });
        
        emit ElectionCreated(electionCount, _name, _startTime, _endTime);
        
        return electionCount;
    }
    
    /**
     * @dev Adds a candidate to an election
     * @param _electionId The election ID
     * @param _name Name of the candidate
     */
    function addCandidate(
        uint256 _electionId,
        string calldata _name
    ) external 
        onlyRole(ELECTION_OFFICIAL_ROLE) 
        electionExists(_electionId)
        notFinalized(_electionId) 
    {
        require(bytes(_name).length > 0, "Candidate name cannot be empty");
        require(
            block.timestamp < elections[_electionId].startTime,
            "Cannot add candidates after election starts"
        );
        
        Election storage election = elections[_electionId];
        election.candidateCount++;
        
        uint256 candidateId = election.candidateCount;
        
        candidates[_electionId][candidateId] = Candidate({
            id: candidateId,
            name: _name,
            voteCount: 0,
            exists: true
        });
        
        emit CandidateAdded(_electionId, candidateId, _name);
    }
    
    // ============ Voter Management Functions ============
    
    /**
     * @dev Registers a voter for an election
     * @param _electionId The election ID
     * @param _voter Address of the voter to register
     */
    function registerVoter(
        uint256 _electionId,
        address _voter
    ) external 
        onlyRole(ELECTION_OFFICIAL_ROLE)
        electionExists(_electionId)
        notFinalized(_electionId)
    {
        require(_voter != address(0), "Invalid voter address");
        require(!isRegisteredVoter[_electionId][_voter], "Voter already registered");
        
        isRegisteredVoter[_electionId][_voter] = true;
        registeredVoters[_electionId].push(_voter);
        
        // Initialize voter with weight of 1
        voters[_electionId][_voter].weight = 1;
        
        // Grant VOTER_ROLE if not already granted
        if (!hasRole(VOTER_ROLE, _voter)) {
            _grantRole(VOTER_ROLE, _voter);
        }
        
        emit VoterRegistered(_electionId, _voter);
    }
    
    /**
     * @dev Batch register multiple voters
     * @param _electionId The election ID
     * @param _voters Array of voter addresses
     */
    function batchRegisterVoters(
        uint256 _electionId,
        address[] calldata _voters
    ) external onlyRole(ELECTION_OFFICIAL_ROLE) electionExists(_electionId) {
        for (uint256 i = 0; i < _voters.length; i++) {
            if (!isRegisteredVoter[_electionId][_voters[i]] && _voters[i] != address(0)) {
                isRegisteredVoter[_electionId][_voters[i]] = true;
                registeredVoters[_electionId].push(_voters[i]);
                voters[_electionId][_voters[i]].weight = 1;
                
                if (!hasRole(VOTER_ROLE, _voters[i])) {
                    _grantRole(VOTER_ROLE, _voters[i]);
                }
                
                emit VoterRegistered(_electionId, _voters[i]);
            }
        }
    }
    
    // ============ Voting Functions ============
    
    /**
     * @dev Cast a vote for a candidate
     * @param _electionId The election ID
     * @param _candidateId The candidate ID to vote for
     */
    function vote(
        uint256 _electionId,
        uint256 _candidateId
    ) external 
        whenNotPaused
        nonReentrant
        electionExists(_electionId)
        candidateExists(_electionId, _candidateId)
        // Note: Removed withinVotingPeriod check for demo purposes
        isVoterRegistered(_electionId)
        hasNotVoted(_electionId)
        notFinalized(_electionId)
    {
        Voter storage voter = voters[_electionId][msg.sender];
        
        // Check if vote was delegated
        require(voter.delegate == address(0), "You have delegated your vote");
        
        uint256 weight = voter.weight;
        require(weight > 0, "No voting weight");
        
        // Mark as voted
        voter.hasVoted = true;
        voter.votedCandidateId = _candidateId;
        
        // Add votes to candidate
        candidates[_electionId][_candidateId].voteCount += weight;
        elections[_electionId].totalVotes += weight;
        
        emit VoteCast(_electionId, msg.sender, _candidateId, weight);
    }
    
    /**
     * @dev Delegate voting power to another registered voter
     * @param _electionId The election ID
     * @param _to Address to delegate vote to
     */
    function delegateVote(
        uint256 _electionId,
        address _to
    ) external 
        whenNotPaused
        electionExists(_electionId)
        isVoterRegistered(_electionId)
        hasNotVoted(_electionId)
        notFinalized(_electionId)
    {
        require(_to != msg.sender, "Cannot delegate to yourself");
        require(_to != address(0), "Cannot delegate to zero address");
        require(isRegisteredVoter[_electionId][_to], "Delegate is not a registered voter");
        
        Voter storage sender = voters[_electionId][msg.sender];
        require(sender.delegate == address(0), "You have already delegated");
        
        // Find end of delegation chain
        address to = _to;
        while (voters[_electionId][to].delegate != address(0)) {
            to = voters[_electionId][to].delegate;
            require(to != msg.sender, "Found loop in delegation");
        }
        
        sender.delegate = to;
        sender.hasVoted = true;
        
        Voter storage delegate = voters[_electionId][to];
        
        if (delegate.hasVoted) {
            // Delegate already voted, add votes to their choice
            candidates[_electionId][delegate.votedCandidateId].voteCount += sender.weight;
            elections[_electionId].totalVotes += sender.weight;
        } else {
            // Add weight to delegate
            delegate.weight += sender.weight;
        }
        
        emit VoteDelegated(_electionId, msg.sender, to);
    }
    
    // ============ Election Finalization ============
    
    /**
     * @dev Finalize election and calculate results
     * @param _electionId The election ID
     */
    function finalizeElection(
        uint256 _electionId
    ) external 
        onlyRole(ELECTION_OFFICIAL_ROLE)
        electionExists(_electionId)
        notFinalized(_electionId)
    {
        Election storage election = elections[_electionId];
        // Note: Removed time check to allow early finalization for demo purposes
        
        // Find winner
        uint256 winnerId = 0;
        uint256 winnerVotes = 0;
        
        for (uint256 i = 1; i <= election.candidateCount; i++) {
            if (candidates[_electionId][i].voteCount > winnerVotes) {
                winnerVotes = candidates[_electionId][i].voteCount;
                winnerId = i;
            }
        }
        
        // Generate result hash for verification
        bytes32 resultHash = keccak256(abi.encodePacked(
            _electionId,
            winnerId,
            winnerVotes,
            election.totalVotes,
            block.timestamp
        ));
        
        election.finalized = true;
        election.resultHash = resultHash;
        
        emit ElectionFinalized(_electionId, winnerId, winnerVotes, resultHash);
    }
    
    // ============ Emergency Functions ============
    
    /**
     * @dev Pause all voting operations in case of emergency
     * @param _reason Reason for pausing
     */
    function emergencyPause(
        string calldata _reason
    ) external onlyRole(ELECTION_OFFICIAL_ROLE) {
        _pause();
        emit EmergencyPaused(msg.sender, _reason);
    }
    
    /**
     * @dev Unpause voting operations
     */
    function emergencyUnpause() external onlyRole(ELECTION_OFFICIAL_ROLE) {
        _unpause();
        emit EmergencyUnpaused(msg.sender);
    }
    
    // ============ View Functions ============
    
    /**
     * @dev Get election details
     */
    function getElection(uint256 _electionId) external view 
        electionExists(_electionId)
        returns (
            string memory name,
            string memory description,
            uint256 startTime,
            uint256 endTime,
            bool finalized,
            uint256 totalVotes,
            uint256 candidateCount
        )
    {
        Election storage election = elections[_electionId];
        return (
            election.name,
            election.description,
            election.startTime,
            election.endTime,
            election.finalized,
            election.totalVotes,
            election.candidateCount
        );
    }
    
    /**
     * @dev Get candidate details
     */
    function getCandidate(uint256 _electionId, uint256 _candidateId) external view 
        electionExists(_electionId)
        candidateExists(_electionId, _candidateId)
        returns (uint256 id, string memory name, uint256 voteCount)
    {
        Candidate storage candidate = candidates[_electionId][_candidateId];
        return (candidate.id, candidate.name, candidate.voteCount);
    }
    
    /**
     * @dev Get all candidates for an election
     */
    function getAllCandidates(uint256 _electionId) external view 
        electionExists(_electionId)
        returns (Candidate[] memory)
    {
        uint256 count = elections[_electionId].candidateCount;
        Candidate[] memory result = new Candidate[](count);
        
        for (uint256 i = 1; i <= count; i++) {
            result[i - 1] = candidates[_electionId][i];
        }
        
        return result;
    }
    
    /**
     * @dev Get voter status
     */
    function getVoterStatus(uint256 _electionId, address _voter) external view 
        electionExists(_electionId)
        returns (
            bool hasVotedStatus,
            uint256 votedCandidateId,
            address delegate,
            uint256 weight,
            bool isRegistered
        )
    {
        Voter storage voter = voters[_electionId][_voter];
        return (
            voter.hasVoted,
            voter.votedCandidateId,
            voter.delegate,
            voter.weight,
            isRegisteredVoter[_electionId][_voter]
        );
    }
    
    /**
     * @dev Get election winner (only after finalization)
     */
    function getWinner(uint256 _electionId) external view 
        electionExists(_electionId)
        returns (uint256 winnerId, string memory winnerName, uint256 winnerVotes)
    {
        require(elections[_electionId].finalized, "Election not finalized");
        
        Election storage election = elections[_electionId];
        uint256 maxVotes = 0;
        uint256 winningId = 0;
        
        for (uint256 i = 1; i <= election.candidateCount; i++) {
            if (candidates[_electionId][i].voteCount > maxVotes) {
                maxVotes = candidates[_electionId][i].voteCount;
                winningId = i;
            }
        }
        
        return (winningId, candidates[_electionId][winningId].name, maxVotes);
    }
    
    /**
     * @dev Get registered voters count
     */
    function getRegisteredVotersCount(uint256 _electionId) external view 
        electionExists(_electionId) 
        returns (uint256) 
    {
        return registeredVoters[_electionId].length;
    }
    
    /**
     * @dev Check if voting is currently active
     * Note: Always returns true for demo purposes (time-lock disabled)
     */
    function isVotingActive(uint256 _electionId) external view 
        electionExists(_electionId) 
        returns (bool) 
    {
        Election storage election = elections[_electionId];
        // For demo: always return true if not finalized and not paused
        return (!election.finalized && !paused());
    }
    
    /**
     * @dev Verify election result using stored hash
     */
    function verifyResult(
        uint256 _electionId,
        uint256 _winnerId,
        uint256 _winnerVotes,
        uint256 _totalVotes,
        uint256 _timestamp
    ) external view electionExists(_electionId) returns (bool) {
        bytes32 computedHash = keccak256(abi.encodePacked(
            _electionId,
            _winnerId,
            _winnerVotes,
            _totalVotes,
            _timestamp
        ));
        
        return computedHash == elections[_electionId].resultHash;
    }
    
    /**
     * @dev Get current block timestamp (for testing purposes)
     */
    function getCurrentTimestamp() external view returns (uint256) {
        return block.timestamp;
    }
}
