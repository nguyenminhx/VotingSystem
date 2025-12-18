// ============ Contract ABI ============
const CONTRACT_ABI = [
    // Events
    "event ElectionCreated(uint256 indexed electionId, string name, uint256 startTime, uint256 endTime)",
    "event CandidateAdded(uint256 indexed electionId, uint256 indexed candidateId, string name)",
    "event VoterRegistered(uint256 indexed electionId, address indexed voter)",
    "event VoteCast(uint256 indexed electionId, address indexed voter, uint256 indexed candidateId, uint256 weight)",
    "event VoteDelegated(uint256 indexed electionId, address indexed from, address indexed to)",
    "event ElectionFinalized(uint256 indexed electionId, uint256 winnerId, uint256 winnerVotes, bytes32 resultHash)",
    "event EmergencyPaused(address indexed by, string reason)",
    "event EmergencyUnpaused(address indexed by)",

    // View Functions
    "function electionCount() view returns (uint256)",
    "function elections(uint256) view returns (uint256 id, string name, string description, uint256 startTime, uint256 endTime, bool finalized, uint256 totalVotes, uint256 candidateCount, bytes32 resultHash)",
    "function getElection(uint256 _electionId) view returns (string name, string description, uint256 startTime, uint256 endTime, bool finalized, uint256 totalVotes, uint256 candidateCount)",
    "function getCandidate(uint256 _electionId, uint256 _candidateId) view returns (uint256 id, string name, uint256 voteCount)",
    "function getAllCandidates(uint256 _electionId) view returns (tuple(uint256 id, string name, uint256 voteCount, bool exists)[])",
    "function getVoterStatus(uint256 _electionId, address _voter) view returns (bool hasVotedStatus, uint256 votedCandidateId, address delegate, uint256 weight, bool isRegistered)",
    "function getWinner(uint256 _electionId) view returns (uint256 winnerId, string winnerName, uint256 winnerVotes)",
    "function getRegisteredVotersCount(uint256 _electionId) view returns (uint256)",
    "function isVotingActive(uint256 _electionId) view returns (bool)",
    "function getCurrentTimestamp() view returns (uint256)",
    "function paused() view returns (bool)",
    "function hasRole(bytes32 role, address account) view returns (bool)",
    "function DEFAULT_ADMIN_ROLE() view returns (bytes32)",
    "function ELECTION_OFFICIAL_ROLE() view returns (bytes32)",
    "function VOTER_ROLE() view returns (bytes32)",

    // Write Functions
    "function createElection(string _name, string _description, uint256 _startTime, uint256 _endTime) returns (uint256)",
    "function addCandidate(uint256 _electionId, string _name)",
    "function registerVoter(uint256 _electionId, address _voter)",
    "function batchRegisterVoters(uint256 _electionId, address[] _voters)",
    "function vote(uint256 _electionId, uint256 _candidateId)",
    "function delegateVote(uint256 _electionId, address _to)",
    "function finalizeElection(uint256 _electionId)",
    "function emergencyPause(string _reason)",
    "function emergencyUnpause()"
];

// Contract address - Update this after deployment
let CONTRACT_ADDRESS = "";

// ============ State Variables ============
let provider = null;
let signer = null;
let contract = null;
let currentAccount = null;
let isElectionOfficial = false;
let elections = [];
let currentOpenElectionId = null;

// ============ DOM Elements ============
const elements = {
    connectWalletBtn: document.getElementById('connect-wallet'),
    walletInfo: document.getElementById('wallet-info'),
    networkBadge: document.getElementById('network-badge'),
    networkName: document.getElementById('network-name'),
    accountAddress: document.getElementById('account-address'),
    accountBalance: document.getElementById('account-balance'),
    contractAddress: document.getElementById('contract-address'),
    contractStatus: document.getElementById('contract-status'),
    userRole: document.getElementById('user-role'),
    pauseStatus: document.getElementById('pause-status'),
    loadingOverlay: document.getElementById('loading-overlay'),
    toastContainer: document.getElementById('toast-container'),
    modal: document.getElementById('election-modal'),
    modalBody: document.getElementById('modal-body'),

    // Stats
    statElections: document.getElementById('stat-elections'),
    statActive: document.getElementById('stat-active'),
    statCandidates: document.getElementById('stat-candidates'),
    statVotes: document.getElementById('stat-votes'),

    // Lists
    recentElections: document.getElementById('recent-elections'),
    electionsList: document.getElementById('elections-list'),

    // Forms
    createElectionForm: document.getElementById('create-election-form'),
    addCandidateForm: document.getElementById('add-candidate-form'),
    registerVoterForm: document.getElementById('register-voter-form'),

    // Selects
    candidateElection: document.getElementById('candidate-election'),
    voterElection: document.getElementById('voter-election'),
    finalizeElection: document.getElementById('finalize-election'),

    // Buttons
    pauseBtn: document.getElementById('pause-btn'),
    unpauseBtn: document.getElementById('unpause-btn'),
    finalizeBtn: document.getElementById('finalize-btn')
};

// ============ Initialization ============
document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
    setupEventListeners();
    checkExistingConnection();
});

async function initializeApp() {
    // Set default datetime values
    const now = new Date();
    const startTime = new Date(now.getTime() + 60 * 60 * 1000); // +1 hour
    const endTime = new Date(now.getTime() + 24 * 60 * 60 * 1000); // +24 hours

    document.getElementById('start-time').value = formatDateTimeLocal(startTime);
    document.getElementById('end-time').value = formatDateTimeLocal(endTime);
}

function setupEventListeners() {
    // Navigation
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => switchSection(btn.dataset.section));
    });

    // Wallet
    elements.connectWalletBtn.addEventListener('click', connectWallet);

    // Tab filters
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            filterElections(e.target.dataset.filter);
        });
    });

    // Forms
    elements.createElectionForm.addEventListener('submit', handleCreateElection);
    elements.addCandidateForm.addEventListener('submit', handleAddCandidate);
    elements.registerVoterForm.addEventListener('submit', handleRegisterVoter);

    // Emergency buttons
    elements.pauseBtn.addEventListener('click', handlePause);
    elements.unpauseBtn.addEventListener('click', handleUnpause);
    elements.finalizeBtn.addEventListener('click', handleFinalize);

    // Modal
    document.querySelector('.modal-close').addEventListener('click', closeModal);
    elements.modal.addEventListener('click', (e) => {
        if (e.target === elements.modal) closeModal();
    });

    // Ethereum events
    if (window.ethereum) {
        window.ethereum.on('accountsChanged', handleAccountsChanged);
        window.ethereum.on('chainChanged', () => window.location.reload());
    }
}

// ============ Wallet Connection ============
async function checkExistingConnection() {
    if (window.ethereum) {
        const accounts = await window.ethereum.request({ method: 'eth_accounts' });
        if (accounts.length > 0) {
            await connectWallet();
        }
    }
}

async function connectWallet() {
    if (!window.ethereum) {
        showToast('Vui lòng cài đặt MetaMask!', 'error');
        return;
    }

    try {
        showLoading();

        // Request accounts
        const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
        currentAccount = accounts[0];

        // Setup provider and signer
        provider = new ethers.BrowserProvider(window.ethereum);
        signer = await provider.getSigner();

        // Get network info
        const network = await provider.getNetwork();
        updateNetworkInfo(network);

        // Get contract address from artifacts or prompt
        await loadContractAddress();

        if (CONTRACT_ADDRESS) {
            contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
            await updateUserRole();
            await loadAllData();
        }

        // Update UI
        updateWalletUI();

        hideLoading();
        showToast('Kết nối ví thành công!', 'success');

    } catch (error) {
        hideLoading();
        console.error('Connection error:', error);
        showToast('Lỗi kết nối: ' + error.message, 'error');
    }
}

async function loadContractAddress() {
    // Try to load from deployed artifacts
    try {
        const response = await fetch('../artifacts/contracts/VotingSystem.sol/VotingSystem.json');
        if (response.ok) {
            // For local development, we'll prompt for the address
            // In production, this would be stored after deployment
        }
    } catch (e) {
        // Ignore
    }

    // Check localStorage
    const savedAddress = localStorage.getItem('votingSystemAddress');
    if (savedAddress && ethers.isAddress(savedAddress)) {
        CONTRACT_ADDRESS = savedAddress;
        return;
    }

    // Prompt user
    const address = prompt('Nhập địa chỉ contract VotingSystem (hoặc để trống nếu chưa deploy):');
    if (address && ethers.isAddress(address)) {
        CONTRACT_ADDRESS = address;
        localStorage.setItem('votingSystemAddress', address);
    }
}

async function handleAccountsChanged(accounts) {
    if (accounts.length === 0) {
        disconnectWallet();
    } else {
        // Refresh the page when switching accounts to ensure UI is fully updated
        window.location.reload();
    }
}

function disconnectWallet() {
    currentAccount = null;
    signer = null;
    contract = null;

    elements.connectWalletBtn.classList.remove('hidden');
    elements.walletInfo.classList.add('hidden');
    elements.networkBadge.classList.add('hidden');

    showToast('Đã ngắt kết nối ví', 'info');
}

async function updateWalletUI() {
    elements.connectWalletBtn.classList.add('hidden');
    elements.walletInfo.classList.remove('hidden');

    const shortAddress = `${currentAccount.slice(0, 6)}...${currentAccount.slice(-4)}`;
    elements.accountAddress.textContent = shortAddress;

    const balance = await provider.getBalance(currentAccount);
    elements.accountBalance.textContent = `${parseFloat(ethers.formatEther(balance)).toFixed(4)} ETH`;

    if (CONTRACT_ADDRESS) {
        elements.contractAddress.textContent = `${CONTRACT_ADDRESS.slice(0, 10)}...${CONTRACT_ADDRESS.slice(-8)}`;
        elements.contractStatus.innerHTML = '<span class="status-badge status-active">Đã kết nối</span>';
    }
}

function updateNetworkInfo(network) {
    elements.networkBadge.classList.remove('hidden');

    const networkNames = {
        '31337': 'Localhost',
        '1': 'Mainnet',
        '5': 'Goerli',
        '11155111': 'Sepolia'
    };

    elements.networkName.textContent = networkNames[network.chainId.toString()] || `Chain ${network.chainId}`;
}

async function updateUserRole() {
    if (!contract || !currentAccount) return;

    try {
        const ELECTION_OFFICIAL_ROLE = await contract.ELECTION_OFFICIAL_ROLE();
        const DEFAULT_ADMIN_ROLE = await contract.DEFAULT_ADMIN_ROLE();

        const isAdmin = await contract.hasRole(DEFAULT_ADMIN_ROLE, currentAccount);
        isElectionOfficial = await contract.hasRole(ELECTION_OFFICIAL_ROLE, currentAccount);

        let roleText = 'Cử tri';
        if (isAdmin) roleText = '👑 Admin';
        else if (isElectionOfficial) roleText = '🏛️ Election Official';

        elements.userRole.textContent = roleText;

        // Update pause status
        const isPaused = await contract.paused();
        elements.pauseStatus.textContent = isPaused ? 'Tạm dừng' : 'Hoạt động';
        elements.pauseStatus.className = `status-badge ${isPaused ? 'status-paused' : 'status-active'}`;

    } catch (error) {
        console.error('Error getting role:', error);
    }
}

// ============ Data Loading ============
async function loadAllData() {
    if (!contract) return;

    try {
        await loadElections();
        updateStats();
        updateElectionSelects();
    } catch (error) {
        console.error('Error loading data:', error);
        showToast('Lỗi tải dữ liệu', 'error');
    }
}

async function loadElections() {
    elections = [];
    const count = await contract.electionCount();

    for (let i = 1; i <= count; i++) {
        try {
            const election = await contract.getElection(i);
            const candidates = await contract.getAllCandidates(i);
            const votersCount = await contract.getRegisteredVotersCount(i);
            const isActive = await contract.isVotingActive(i);

            elections.push({
                id: i,
                name: election.name,
                description: election.description,
                startTime: Number(election.startTime),
                endTime: Number(election.endTime),
                finalized: election.finalized,
                totalVotes: Number(election.totalVotes),
                candidateCount: Number(election.candidateCount),
                candidates: candidates,
                votersCount: Number(votersCount),
                isActive: isActive
            });
        } catch (error) {
            console.error(`Error loading election ${i}:`, error);
        }
    }

    renderElections();
}

function updateStats() {
    elements.statElections.textContent = elections.length;
    elements.statActive.textContent = elections.filter(e => e.isActive).length;
    elements.statCandidates.textContent = elections.reduce((sum, e) => sum + e.candidateCount, 0);
    elements.statVotes.textContent = elections.reduce((sum, e) => sum + e.totalVotes, 0);
}

function updateElectionSelects() {
    const options = elections
        .filter(e => !e.finalized)
        .map(e => `<option value="${e.id}">${e.name}</option>`)
        .join('');

    const defaultOption = '<option value="">Chọn cuộc bầu cử</option>';

    elements.candidateElection.innerHTML = defaultOption + options;
    elements.voterElection.innerHTML = defaultOption + options;
    elements.finalizeElection.innerHTML = defaultOption + elections
        .filter(e => !e.finalized)
        .map(e => `<option value="${e.id}">${e.name}</option>`)
        .join('');
}

// ============ Rendering ============
function renderElections() {
    const now = Date.now() / 1000;

    const html = elections.length === 0
        ? getEmptyState()
        : elections.map(e => createElectionCard(e, now)).join('');

    elements.recentElections.innerHTML = html;
    elements.electionsList.innerHTML = html;

    // Add click handlers
    document.querySelectorAll('.election-card').forEach(card => {
        card.addEventListener('click', () => openElectionModal(parseInt(card.dataset.id)));
    });
}

function createElectionCard(election, now) {
    const status = getElectionStatus(election, now);
    const progressPercent = election.candidateCount > 0
        ? Math.min((election.totalVotes / election.votersCount) * 100 || 0, 100)
        : 0;

    return `
        <div class="election-card" data-id="${election.id}">
            <div class="election-card-header">
                <h3>${escapeHtml(election.name)}</h3>
                <p>${escapeHtml(election.description || 'Không có mô tả')}</p>
            </div>
            <div class="election-card-body">
                <div class="election-info-row">
                    <span>Trạng thái</span>
                    <span class="status-badge ${status.class}">${status.text}</span>
                </div>
                <div class="election-info-row">
                    <span>Ứng viên</span>
                    <span>${election.candidateCount}</span>
                </div>
                <div class="election-info-row">
                    <span>Tổng phiếu</span>
                    <span>${election.totalVotes}</span>
                </div>
                <div class="election-info-row">
                    <span>Thời gian</span>
                    <span>${formatDateTime(election.startTime)} - ${formatDateTime(election.endTime)}</span>
                </div>
                <div class="election-progress">
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${progressPercent}%"></div>
                    </div>
                </div>
            </div>
            <div class="election-card-footer">
                <span>${election.votersCount} cử tri đăng ký</span>
                <span class="btn-icon">→</span>
            </div>
        </div>
    `;
}

function getElectionStatus(election, now) {
    if (election.finalized) return { text: 'Đã kết thúc', class: 'status-ended' };
    if (now < election.startTime) return { text: 'Sắp diễn ra', class: 'status-upcoming' };
    if (now > election.endTime) return { text: 'Chờ kết thúc', class: 'status-paused' };
    return { text: 'Đang diễn ra', class: 'status-active' };
}

function filterElections(filter) {
    const now = Date.now() / 1000;
    let filtered = elections;

    switch (filter) {
        case 'active':
            filtered = elections.filter(e => e.isActive);
            break;
        case 'upcoming':
            filtered = elections.filter(e => now < e.startTime);
            break;
        case 'ended':
            filtered = elections.filter(e => e.finalized || now > e.endTime);
            break;
    }

    elements.electionsList.innerHTML = filtered.length === 0
        ? getEmptyState()
        : filtered.map(e => createElectionCard(e, now)).join('');

    document.querySelectorAll('.election-card').forEach(card => {
        card.addEventListener('click', () => openElectionModal(parseInt(card.dataset.id)));
    });
}

// ============ Modal ============
async function openElectionModal(electionId) {
    currentOpenElectionId = electionId;
    const election = elections.find(e => e.id === electionId);
    if (!election) return;

    let voterStatus = null;
    if (currentAccount && contract) {
        try {
            voterStatus = await contract.getVoterStatus(electionId, currentAccount);
        } catch (e) {
            console.error('Error getting voter status:', e);
        }
    }

    const now = Date.now() / 1000;
    const status = getElectionStatus(election, now);

    // Get fresh isActive status from contract
    let isVotingActive = election.isActive;
    try {
        isVotingActive = await contract.isVotingActive(electionId);
    } catch (e) {
        console.error('Error checking voting active status:', e);
    }

    const canVote = isVotingActive && voterStatus?.isRegistered && !voterStatus?.hasVotedStatus;

    // Debug logging
    console.log('Vote eligibility check:', {
        electionId,
        isVotingActive,
        isRegistered: voterStatus?.isRegistered,
        hasVotedStatus: voterStatus?.hasVotedStatus,
        canVote
    });

    let winnerHtml = '';
    if (election.finalized) {
        try {
            const winner = await contract.getWinner(electionId);
            winnerHtml = `
                <div class="voter-actions" style="background: var(--success-bg); border: 1px solid var(--success);">
                    <h4>🏆 Người chiến thắng</h4>
                    <p style="font-size: 1.3rem; font-weight: 700;">${escapeHtml(winner.winnerName)}</p>
                    <p style="color: var(--text-secondary);">${winner.winnerVotes.toString()} phiếu bầu</p>
                </div>
            `;
        } catch (e) {
            console.error('Error getting winner:', e);
        }
    }

    elements.modalBody.innerHTML = `
        <div class="modal-election-header">
            <h2>${escapeHtml(election.name)}</h2>
            <p>${escapeHtml(election.description || '')}</p>
            <div style="margin-top: 1rem;">
                <span class="status-badge ${status.class}">${status.text}</span>
            </div>
        </div>
        
        ${winnerHtml}
        
        <div style="margin-bottom: 1.5rem;">
            <p><strong>Thời gian:</strong> ${formatDateTime(election.startTime)} - ${formatDateTime(election.endTime)}</p>
            <p><strong>Tổng phiếu:</strong> ${election.totalVotes} / ${election.votersCount} cử tri</p>
        </div>
        
        ${voterStatus ? `
            <div class="voter-actions">
                <h4>📋 Trạng thái của bạn</h4>
                <p>Đăng ký: ${voterStatus.isRegistered ? '✅ Đã đăng ký' : '❌ Chưa đăng ký'}</p>
                <p>Đã bỏ phiếu: ${voterStatus.hasVotedStatus ? '✅ Đã bỏ phiếu' : '❌ Chưa bỏ phiếu'}</p>
                ${voterStatus.delegate !== ethers.ZeroAddress ? `<p>Ủy quyền cho: ${voterStatus.delegate}</p>` : ''}
            </div>
        ` : ''}
        
        <h3 style="margin-bottom: 1rem;">Danh sách ứng viên</h3>
        <div class="candidates-list">
            ${election.candidates.map((c, idx) => `
                <div class="candidate-item ${canVote ? 'hoverable' : ''}" 
                     data-candidate-id="${c.id}"
                     ${canVote ? `onclick="castVote(${electionId}, ${c.id})"` : ''}>
                    <div class="candidate-info">
                        <div class="candidate-number">${idx + 1}</div>
                        <span class="candidate-name">${escapeHtml(c.name)}</span>
                    </div>
                    <div class="candidate-votes">
                        <span class="vote-count">${c.voteCount.toString()}</span>
                        <span class="vote-label">phiếu</span>
                    </div>
                </div>
            `).join('')}
        </div>
        
        ${canVote && !voterStatus?.hasVotedStatus ? `
            <div class="voter-actions">
                <h4>🗳️ Ủy quyền bỏ phiếu (tùy chọn)</h4>
                <div class="delegate-form">
                    <input type="text" id="delegate-address" placeholder="Địa chỉ ví người được ủy quyền (0x...)">
                    <button class="btn btn-secondary" onclick="delegateVote(${electionId})">Ủy quyền</button>
                </div>
            </div>
        ` : ''}
    `;

    elements.modal.classList.add('active');
}

function closeModal() {
    currentOpenElectionId = null;
    elements.modal.classList.remove('active');
}

// ============ Actions ============
async function handleCreateElection(e) {
    e.preventDefault();

    if (!contract || !isElectionOfficial) {
        showToast('Bạn không có quyền tạo cuộc bầu cử', 'error');
        return;
    }

    const name = document.getElementById('election-name').value;
    const description = document.getElementById('election-description').value;
    const startTime = Math.floor(new Date(document.getElementById('start-time').value).getTime() / 1000);
    const endTime = Math.floor(new Date(document.getElementById('end-time').value).getTime() / 1000);

    try {
        showLoading();
        const tx = await contract.createElection(name, description, startTime, endTime);
        await tx.wait();

        showToast('Tạo cuộc bầu cử thành công!', 'success');
        e.target.reset();
        await loadAllData();
        hideLoading();
    } catch (error) {
        hideLoading();
        showToast('Lỗi: ' + parseError(error), 'error');
    }
}

async function handleAddCandidate(e) {
    e.preventDefault();

    if (!contract || !isElectionOfficial) {
        showToast('Bạn không có quyền thêm ứng viên', 'error');
        return;
    }

    const electionId = document.getElementById('candidate-election').value;
    const name = document.getElementById('candidate-name').value;

    try {
        showLoading();
        const tx = await contract.addCandidate(electionId, name);
        await tx.wait();

        showToast('Thêm ứng viên thành công!', 'success');
        document.getElementById('candidate-name').value = '';
        await loadAllData();
        hideLoading();
    } catch (error) {
        hideLoading();
        showToast('Lỗi: ' + parseError(error), 'error');
    }
}

async function handleRegisterVoter(e) {
    e.preventDefault();

    if (!contract || !isElectionOfficial) {
        showToast('Bạn không có quyền đăng ký cử tri', 'error');
        return;
    }

    const electionId = document.getElementById('voter-election').value;
    const voterAddress = document.getElementById('voter-address').value;

    if (!ethers.isAddress(voterAddress)) {
        showToast('Địa chỉ ví không hợp lệ', 'error');
        return;
    }

    try {
        showLoading();
        const tx = await contract.registerVoter(electionId, voterAddress);
        await tx.wait();

        showToast('Đăng ký cử tri thành công!', 'success');
        document.getElementById('voter-address').value = '';
        await loadAllData();
        hideLoading();
    } catch (error) {
        hideLoading();
        showToast('Lỗi: ' + parseError(error), 'error');
    }
}

async function castVote(electionId, candidateId) {
    if (!contract) return;

    const confirm = window.confirm(`Bạn có chắc muốn bỏ phiếu cho ứng viên số ${candidateId}?`);
    if (!confirm) return;

    try {
        showLoading();
        const tx = await contract.vote(electionId, candidateId);
        await tx.wait();

        showToast('Bỏ phiếu thành công!', 'success');
        await loadAllData();
        closeModal();
        hideLoading();
    } catch (error) {
        hideLoading();
        showToast('Lỗi: ' + parseError(error), 'error');
    }
}

async function delegateVote(electionId) {
    if (!contract) return;

    const delegateAddress = document.getElementById('delegate-address').value;

    if (!ethers.isAddress(delegateAddress)) {
        showToast('Địa chỉ ví không hợp lệ', 'error');
        return;
    }

    try {
        showLoading();
        const tx = await contract.delegateVote(electionId, delegateAddress);
        await tx.wait();

        showToast('Ủy quyền bỏ phiếu thành công!', 'success');
        await loadAllData();
        closeModal();
        hideLoading();
    } catch (error) {
        hideLoading();
        showToast('Lỗi: ' + parseError(error), 'error');
    }
}

async function handlePause() {
    if (!contract || !isElectionOfficial) {
        showToast('Bạn không có quyền tạm dừng hệ thống', 'error');
        return;
    }

    const reason = prompt('Nhập lý do tạm dừng:');
    if (!reason) return;

    try {
        showLoading();
        const tx = await contract.emergencyPause(reason);
        await tx.wait();

        showToast('Đã tạm dừng hệ thống!', 'warning');
        await updateUserRole();
        hideLoading();
    } catch (error) {
        hideLoading();
        showToast('Lỗi: ' + parseError(error), 'error');
    }
}

async function handleUnpause() {
    if (!contract || !isElectionOfficial) {
        showToast('Bạn không có quyền', 'error');
        return;
    }

    try {
        showLoading();
        const tx = await contract.emergencyUnpause();
        await tx.wait();

        showToast('Đã tiếp tục hệ thống!', 'success');
        await updateUserRole();
        hideLoading();
    } catch (error) {
        hideLoading();
        showToast('Lỗi: ' + parseError(error), 'error');
    }
}

async function handleFinalize() {
    const electionId = elements.finalizeElection.value;
    if (!electionId) {
        showToast('Vui lòng chọn cuộc bầu cử', 'error');
        return;
    }

    if (!contract || !isElectionOfficial) {
        showToast('Bạn không có quyền', 'error');
        return;
    }

    try {
        showLoading();
        const tx = await contract.finalizeElection(electionId);
        await tx.wait();

        showToast('Đã kết thúc và công bố kết quả!', 'success');
        await loadAllData();
        hideLoading();
    } catch (error) {
        hideLoading();
        showToast('Lỗi: ' + parseError(error), 'error');
    }
}

// ============ UI Helpers ============
function switchSection(section) {
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.section === section);
    });

    document.querySelectorAll('.section').forEach(sec => {
        sec.classList.toggle('active', sec.id === `${section}-section`);
    });
}

function showLoading() {
    elements.loadingOverlay.classList.remove('hidden');
}

function hideLoading() {
    elements.loadingOverlay.classList.add('hidden');
}

function showToast(message, type = 'info') {
    const icons = {
        success: '✅',
        error: '❌',
        warning: '⚠️',
        info: 'ℹ️'
    };

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
        <span class="toast-icon">${icons[type]}</span>
        <span class="toast-message">${escapeHtml(message)}</span>
    `;

    elements.toastContainer.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100px)';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

function getEmptyState() {
    return `
        <div class="empty-state">
            <span class="empty-icon">📭</span>
            <p>Chưa có cuộc bầu cử nào</p>
        </div>
    `;
}

// ============ Utility Functions ============
function formatDateTime(timestamp) {
    return new Date(timestamp * 1000).toLocaleString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function formatDateTimeLocal(date) {
    const offset = date.getTimezoneOffset() * 60000;
    return new Date(date - offset).toISOString().slice(0, 16);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function parseError(error) {
    if (error.reason) return error.reason;
    if (error.message) {
        const match = error.message.match(/reason="([^"]+)"/);
        if (match) return match[1];
        return error.message.slice(0, 100);
    }
    return 'Đã xảy ra lỗi';
}

// Make functions globally available for inline onclick handlers
window.castVote = castVote;
window.delegateVote = delegateVote;
