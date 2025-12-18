# 🗳️ VotingSystem - Decentralized Voting Platform

<div align="center">

![Solidity](https://img.shields.io/badge/Solidity-0.8.20-blue?logo=solidity)
![Hardhat](https://img.shields.io/badge/Hardhat-2.19-yellow)
![OpenZeppelin](https://img.shields.io/badge/OpenZeppelin-5.0-purple)
![License](https://img.shields.io/badge/License-MIT-green)

**Hệ thống bỏ phiếu phi tập trung an toàn trên blockchain Ethereum**

[Demo](#demo) • [Tính năng](#tính-năng) • [Cài đặt](#cài-đặt) • [Kiến trúc](#kiến-trúc) • [Bảo mật](#bảo-mật) • [API](#api)

</div>

---

## 📋 Tổng quan

VotingSystem là một hệ thống bỏ phiếu phi tập trung được xây dựng trên Ethereum blockchain, đảm bảo tính minh bạch, bảo mật và không thể giả mạo. Dự án bao gồm:

- **Smart Contract**: Solidity với OpenZeppelin
- **Unit Tests**: 45+ test cases với Hardhat
- **Security Audit**: Slither static analysis
- **Web DApp**: Giao diện web hiện đại với MetaMask integration

---

## ✨ Tính năng

### Core Features (Theo yêu cầu)

| Tính năng | Mô tả | Trạng thái |
|-----------|-------|------------|
| **Candidate Struct** | Struct với `id`, `name`, `voteCount` | ✅ |
| **RBAC** | ElectionOfficial và Voter roles | ✅ |
| **Time-Lock** | Chỉ vote trong khoảng thời gian cho phép | ✅ |
| **One-Person-One-Vote** | Mapping `hasVoted` ngăn vote trùng | ✅ |

### Advanced Features (Sáng tạo)

| Tính năng | Mô tả |
|-----------|-------|
| **Multi-Election** | Hỗ trợ nhiều cuộc bầu cử đồng thời |
| **Vote Delegation** | Ủy quyền phiếu cho người khác |
| **Emergency Pause** | Tạm dừng hệ thống khi có sự cố |
| **Result Verification** | Hash để verify kết quả |
| **Batch Registration** | Đăng ký nhiều cử tri cùng lúc |
| **Event Logging** | Ghi log tất cả hành động quan trọng |

---

## 🏗️ Kiến trúc

```
┌─────────────────────────────────────────────────────────────────┐
│                        Web DApp (Frontend)                       │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐               │
│  │  Dashboard  │  │  Elections  │  │ Admin Panel │               │
│  └─────────────┘  └─────────────┘  └─────────────┘               │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │ MetaMask / Web3
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Ethereum Blockchain                           │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │                    VotingSystem.sol                          │ │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐       │ │
│  │  │ AccessControl│  │   Pausable   │  │ReentrancyGuard│       │ │
│  │  │   (RBAC)     │  │  (Emergency) │  │  (Security)   │       │ │
│  │  └──────────────┘  └──────────────┘  └──────────────┘       │ │
│  │                                                               │ │
│  │  ┌────────────────────────────────────────────────────┐      │ │
│  │  │                    Core Logic                       │      │ │
│  │  │  • Election Management                              │      │ │
│  │  │  • Candidate Registration                           │      │ │
│  │  │  • Voter Registration                               │      │ │
│  │  │  • Voting (with Time-Lock & One-Person-One-Vote)   │      │ │
│  │  │  • Vote Delegation                                  │      │ │
│  │  │  • Result Finalization                              │      │ │
│  │  └────────────────────────────────────────────────────┘      │ │
│  └─────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

### Cấu trúc dự án

```
voting-system/
├── contracts/
│   └── VotingSystem.sol      # Smart contract chính
├── test/
│   └── VotingSystem.test.js  # 45+ unit tests
├── scripts/
│   └── deploy.js             # Deployment script
├── frontend/
│   ├── index.html            # Web UI
│   ├── styles.css            # Modern dark theme
│   └── app.js                # DApp logic
├── docs/
│   └── SECURITY_AUDIT.md     # Báo cáo bảo mật
├── hardhat.config.js
├── package.json
└── README.md
```

---

## 🚀 Cài đặt & Chạy

### Yêu cầu
- Node.js >= 18.0
- npm >= 9.0
- MetaMask browser extension

### 1. Clone và cài đặt dependencies

```bash
cd voting-system
npm install
```

### 2. Compile smart contracts

```bash
npm run compile
# hoặc
npx hardhat compile
```

### 3. Chạy unit tests

```bash
npm run test
# hoặc
npx hardhat test
```

### 4. Khởi chạy local blockchain

```bash
# Terminal 1: Chạy Hardhat node
npm run node
# hoặc
npx hardhat node
```

### 5. Deploy smart contract

```bash
# Terminal 2: Deploy
npm run deploy:local
# hoặc
npx hardhat run scripts/deploy.js --network localhost
```

### 6. Chạy Web DApp

```bash
# Mở file frontend/index.html trong browser
# Hoặc sử dụng live-server
npx live-server frontend
```

### 7. Kết nối MetaMask

1. Thêm network Localhost vào MetaMask:
   - RPC URL: `http://127.0.0.1:8545`
   - Chain ID: `31337`
   - Currency: ETH

2. Import account từ Hardhat (sử dụng private key từ console)

3. Kết nối ví và nhập địa chỉ contract

---

## 🔐 Bảo mật

### Security Features

| Tính năng | Triển khai | Mục đích |
|-----------|------------|----------|
| **AccessControl** | OpenZeppelin | Phân quyền RBAC |
| **Pausable** | OpenZeppelin | Tạm dừng khẩn cấp |
| **ReentrancyGuard** | OpenZeppelin | Chống reentrancy attack |
| **Time-Lock** | Custom modifier | Giới hạn thời gian vote |
| **One-Person-One-Vote** | Mapping + require | Ngăn double voting |

### Security Audit với Slither

```bash
# Cài đặt Slither
pip install slither-analyzer

# Chạy analysis
npm run analyze
# hoặc
slither ./contracts/ --solc-remaps '@openzeppelin=node_modules/@openzeppelin'
```

### Các vấn đề đã được xử lý

1. ✅ **Reentrancy**: Sử dụng `ReentrancyGuard` từ OpenZeppelin
2. ✅ **Access Control**: `onlyRole` modifier cho mọi hành động quan trọng
3. ✅ **Integer Overflow**: Solidity 0.8+ có built-in overflow checks
4. ✅ **Timestamp Manipulation**: Sử dụng `block.timestamp` với time window đủ lớn
5. ✅ **Front-running**: Không ảnh hưởng do không có giá trị tài chính

---

## 📊 Test Coverage

```
VotingSystem
  Deployment
    ✔ Should set the deployer as admin
    ✔ Should set the deployer as election official
    ✔ Should start with zero elections
  
  Election Creation
    ✔ Should allow election official to create an election
    ✔ Should NOT allow non-official to create an election
    ✔ Should FAIL if start time is after end time
    ✔ Should FAIL if start time is in the past
    ✔ Should FAIL with empty election name
  
  Candidate Management
    ✔ Should allow election official to add candidates
    ✔ Should NOT allow non-official to add candidates
    ✔ Should FAIL to add candidate after election starts
    ✔ Should FAIL with empty candidate name
    ✔ Should FAIL for non-existent election
  
  Voter Registration
    ✔ Should allow election official to register voters
    ✔ Should NOT allow non-official to register voters
    ✔ Should FAIL to register same voter twice
    ✔ Should FAIL to register zero address
    ✔ Should batch register multiple voters
  
  Voting
    ✔ Should allow registered voter to vote during voting period
    ✔ Should update vote count correctly
    ✔ Should FAIL to vote BEFORE voting period (Time-Lock)
    ✔ Should FAIL to vote AFTER voting period (Time-Lock)
    ✔ Should FAIL when voter tries to vote twice (One-Person-One-Vote)
    ✔ Should FAIL when non-registered user tries to vote
    ✔ Should FAIL when voting for non-existent candidate
  
  Vote Delegation
    ✔ Should allow voter to delegate their vote
    ✔ Should increase delegate weight when delegating before vote
    ✔ Should FAIL to delegate to self
    ✔ Should FAIL to delegate to non-registered voter
    ✔ Should FAIL to delegate after already voting
  
  Emergency Pause
    ✔ Should allow official to pause
    ✔ Should FAIL to vote when paused
    ✔ Should allow voting after unpause
    ✔ Should NOT allow non-official to pause
  
  Election Finalization
    ✔ Should allow finalization after end time
    ✔ Should correctly identify the winner
    ✔ Should FAIL to finalize before end time
    ✔ Should FAIL to finalize twice
    ✔ Should NOT allow voting after finalization
  
  View Functions
    ✔ Should return correct election details
    ✔ Should return all candidates
    ✔ Should correctly report voting status
  
  Result Verification
    ✔ Should generate result hash on finalization
  
  Edge Cases
    ✔ Should handle election with no votes
    ✔ Should handle multiple elections independently

  45 passing (2s)
```

---

## 📱 Demo Script

### Kịch bản demo các tính năng

#### 1. Kết nối ví (MetaMask)
```
1. Mở Web DApp
2. Click "Kết nối ví"
3. Approve trong MetaMask
4. Nhập địa chỉ contract
```

#### 2. Tạo cuộc bầu cử (ElectionOfficial)
```
1. Vào tab "Quản trị"
2. Điền thông tin cuộc bầu cử
3. Click "Tạo cuộc bầu cử"
4. Confirm transaction
```

#### 3. Thêm ứng viên
```
1. Chọn cuộc bầu cử
2. Nhập tên ứng viên
3. Click "Thêm ứng viên"
4. Repeat cho các ứng viên khác
```

#### 4. Đăng ký cử tri
```
1. Chọn cuộc bầu cử
2. Nhập địa chỉ ví cử tri
3. Click "Đăng ký cử tri"
```

#### 5. Bỏ phiếu (Voter)
```
1. Chuyển sang tài khoản cử tri
2. Vào tab "Cuộc bầu cử"
3. Click vào cuộc bầu cử
4. Chọn ứng viên và bỏ phiếu
```

#### 6. Ủy quyền bỏ phiếu
```
1. Trong modal cuộc bầu cử
2. Nhập địa chỉ người được ủy quyền
3. Click "Ủy quyền"
```

#### 7. Kết thúc cuộc bầu cử
```
1. Đợi hết thời gian bầu cử
2. Vào "Quản trị" > "Hành động khẩn cấp"
3. Chọn cuộc bầu cử
4. Click "Kết thúc & Công bố kết quả"
```

#### 8. Emergency Pause
```
1. Vào "Quản trị" > "Hành động khẩn cấp"
2. Click "Tạm dừng"
3. Nhập lý do
4. Hệ thống sẽ bị tạm dừng
```

---

## 🔧 API Reference

### Events

| Event | Parameters | Description |
|-------|------------|-------------|
| `ElectionCreated` | electionId, name, startTime, endTime | Khi tạo cuộc bầu cử mới |
| `CandidateAdded` | electionId, candidateId, name | Khi thêm ứng viên |
| `VoterRegistered` | electionId, voter | Khi đăng ký cử tri |
| `VoteCast` | electionId, voter, candidateId, weight | Khi bỏ phiếu |
| `VoteDelegated` | electionId, from, to | Khi ủy quyền phiếu |
| `ElectionFinalized` | electionId, winnerId, winnerVotes, resultHash | Khi kết thúc bầu cử |
| `EmergencyPaused` | by, reason | Khi tạm dừng hệ thống |
| `EmergencyUnpaused` | by | Khi tiếp tục hệ thống |

### Main Functions

```solidity
// Election Management
function createElection(string name, string description, uint256 startTime, uint256 endTime) returns (uint256)
function addCandidate(uint256 electionId, string name)
function finalizeElection(uint256 electionId)

// Voter Management
function registerVoter(uint256 electionId, address voter)
function batchRegisterVoters(uint256 electionId, address[] voters)

// Voting
function vote(uint256 electionId, uint256 candidateId)
function delegateVote(uint256 electionId, address to)

// Emergency
function emergencyPause(string reason)
function emergencyUnpause()

// View Functions
function getElection(uint256 electionId) view returns (...)
function getCandidate(uint256 electionId, uint256 candidateId) view returns (...)
function getAllCandidates(uint256 electionId) view returns (Candidate[])
function getVoterStatus(uint256 electionId, address voter) view returns (...)
function getWinner(uint256 electionId) view returns (...)
function isVotingActive(uint256 electionId) view returns (bool)
```

---

## 📄 License

MIT License - See [LICENSE](LICENSE) for details.

---

## 👥 Contributors

- VotingSystem Team

---

<div align="center">
  <p>Built with ❤️ using Solidity, Hardhat & OpenZeppelin</p>
</div>
