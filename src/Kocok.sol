// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title Kocok - arisan on-chain dengan jaminan berjalan dan kocok bareng
/// @notice Uang dipegang kontrak. Tidak ada admin. Pemanggil draw (biasanya agent) dibayar fee kecil.
/// @dev Aturan lengkapnya ada di SPEC.md. Nomor TUGAS di komentar mengikuti tabel di README.md.
contract Kocok is ReentrancyGuard {
    using SafeERC20 for IERC20;

    // ---------------------------------------------------------------- konstanta
    uint256 public constant MIN_MEMBERS = 3;
    uint256 public constant MAX_MEMBERS = 20;
    uint256 public constant MAX_FEE_BPS = 200; // maksimal 2% dari pot
    uint256 public constant BPS = 10_000;
    // fase setor dan fase buka minimal, ditetapkan saat deploy: 1 jam dan 30 menit di testnet,
    // minimal 24 jam dan 12 jam di mainnet (dijaga script/Deploy.s.sol)
    uint256 public immutable MIN_PERIOD;
    uint256 public immutable MIN_REVEAL_WINDOW;
    uint256 public constant MAX_PHASE = 90 days; // batas atas tiap fase, supaya uang tidak terkunci lama
    uint256 public constant MISS_FINE_BPS = 1_000; // denda antrean: 10% setoran per putaran yang dilewatkan. Asumsi, lihat SPEC.md

    // ---------------------------------------------------------------- tipe data
    enum Status {
        None,
        Open, // menunggu anggota penuh
        Active, // putaran berjalan
        Completed // semua anggota aktif sudah dapat giliran
    }

    struct Group {
        address creator;
        uint8 size;
        uint8 round; // putaran berjalan, mulai dari 1
        uint8 unwonActive; // anggota aktif yang belum dapat giliran
        uint16 feeBps;
        uint16 coverageBps; // berapa persen sisa utang pemenang yang dijamin (10_000 = 100%)
        uint8 deferredCount; // anggota yang sedang antre, maksimal size / 2
        Status status;
        uint256 contribution; // c
        uint256 minCollateral; // batas bawah jaminan gabung
        uint32 period; // lama fase setor (detik)
        uint32 revealWindow; // lama fase buka angka (detik)
        uint64 contributeDeadline;
        uint64 revealDeadline;
        uint256 pot; // uang terkumpul di putaran berjalan
        bytes32 seed; // gabungan angka rahasia yang sudah dibuka
        uint256 uncoveredDebt; // piutang yang tidak tertagih saat grup selesai
        address[] members;
    }

    struct Member {
        bool joined;
        bool won;
        bool expelled;
        uint8 wonRound;
        uint8 lastPaidRound;
        uint8 commitRound;
        uint8 revealedRound;
        uint8 deferredRound; // putaran saat masuk antrean terakhir, 0 kalau tidak antre
        uint16 missCount;
        uint256 collateral; // g yang tersisa
        uint256 withheld; // H yang tersisa
        uint256 claimable; // hadiah yang bisa ditarik pemenang lewat claim
        uint256 debt; // utang ke anggota lain, dilunasi saat grup selesai
        uint256 credit; // piutang dari anggota lain, dibayar saat grup selesai
        bytes32 commitment;
    }

    // ---------------------------------------------------------------- storage
    IERC20 public immutable token;
    uint256 public groupCount;
    mapping(uint256 => Group) internal _groups;
    mapping(uint256 => mapping(address => Member)) internal _members;

    // ---------------------------------------------------------------- event
    event GroupCreated(
        uint256 indexed groupId,
        address indexed creator,
        uint8 size,
        uint256 contribution,
        uint256 minCollateral,
        uint32 period,
        uint32 revealWindow,
        uint16 feeBps,
        uint16 coverageBps
    );
    event Joined(uint256 indexed groupId, address indexed member, uint256 collateral);
    event Left(uint256 indexed groupId, address indexed member, uint256 collateral);
    event GroupStarted(uint256 indexed groupId, uint64 contributeDeadline, uint64 revealDeadline);
    event Contributed(uint256 indexed groupId, uint8 indexed round, address indexed member);
    event Revealed(uint256 indexed groupId, uint8 indexed round, address indexed member);
    event DueCovered(
        uint256 indexed groupId,
        uint8 indexed round,
        address indexed member,
        uint256 fromWithheld,
        uint256 fromCollateral
    );
    event Expelled(uint256 indexed groupId, uint8 indexed round, address indexed member, uint256 forfeited);
    event Deferred(uint256 indexed groupId, uint8 indexed round, address indexed member);
    event RevealFined(uint256 indexed groupId, uint8 indexed round, address indexed member, uint256 fromCollateral, uint256 toDebt);
    event DebtsSettled(uint256 indexed groupId, uint256 paid, uint256 uncovered, uint256 fines);
    event Drawn(
        uint256 indexed groupId,
        uint8 indexed round,
        address indexed winner,
        uint256 toClaim,
        uint256 withheld,
        uint256 fee,
        address keeper,
        bool fallbackSeed
    );
    event NextRound(uint256 indexed groupId, uint8 round, uint64 contributeDeadline, uint64 revealDeadline);
    event GroupCompleted(uint256 indexed groupId);
    event Claimed(uint256 indexed groupId, address indexed member, uint256 amount);
    event Withdrawn(uint256 indexed groupId, address indexed member, uint256 amount);

    // ---------------------------------------------------------------- error
    error InvalidParams();
    error WrongStatus();
    error AlreadyJoined();
    error GroupFull();
    error CollateralTooLow();
    error NotMember();
    error MemberExpelled();
    error AlreadyPaid();
    error MissingCommitment();
    error TooEarly();
    error TooLate();
    error NotCandidate();
    error AlreadyRevealed();
    error BadReveal();
    error NothingToWithdraw();
    error TransferShortfall();

    constructor(IERC20 token_, uint256 minPeriod_, uint256 minRevealWindow_) {
        if (minPeriod_ == 0 || minRevealWindow_ == 0 || minPeriod_ > MAX_PHASE || minRevealWindow_ > MAX_PHASE) {
            revert InvalidParams();
        }
        token = token_;
        MIN_PERIOD = minPeriod_;
        MIN_REVEAL_WINDOW = minRevealWindow_;
    }

    // ================================================================ matematika inti

    /// @notice TUGAS 1 (REVISI). Jaminan berjalan: H = (coverage x sisa utang) - jaminan, minimal 0.
    /// @param remainingRounds putaran yang masih harus dibayar pemenang setelah menang
    /// @param coverageBps bagian sisa utang yang dijamin, dalam basis poin (10_000 = 100%).
    ///        Sisanya (100% - coverage) adalah kredit untuk pemenang.
    /// @dev Kode di bawah adalah versimu dari commit "feat: computeWithholding".
    ///      Revisinya: bagian yang dijamin = remainingRounds * contribution * coverageBps / BPS.
    ///      Kalikan dulu semuanya, baru bagi BPS di akhir (kenapa? coba pikirkan soal pembulatan).
    ///      Tes: forge test --mt computeWithholding
    function computeWithholding(
        uint256 remainingRounds,
        uint256 contribution,
        uint256 collateral,
        uint256 coverageBps
    ) public pure returns (uint256) {
        uint256 owed = remainingRounds * contribution * coverageBps / BPS;
        if (owed > collateral) return owed - collateral;
        return 0;
    }

    function computeCommitment(bytes32 secret, address member, uint256 groupId, uint8 round)
        public
        pure
        returns (bytes32)
    {
        return keccak256(abi.encodePacked(secret, member, groupId, round));
    }

    // ================================================================ aksi

    /// @notice TUGAS 2 (mudah). Ketua membuat grup baru.
    /// @dev Langkah:
    ///      1. revert InvalidParams kalau: size < MIN_MEMBERS atau > MAX_MEMBERS, contribution == 0,
    ///         minCollateral < contribution, period di luar MIN_PERIOD sampai MAX_PHASE,
    ///         revealWindow di luar MIN_REVEAL_WINDOW sampai MAX_PHASE, feeBps > MAX_FEE_BPS,
    ///         coverageBps < minCoverageBps(size) atau coverageBps > BPS
    ///      2. groupId = ++groupCount (id pertama = 1)
    ///      3. isi Group di _groups[groupId]: creator, size, feeBps, coverageBps, status = Open,
    ///         contribution, minCollateral, period, revealWindow
    ///      4. emit GroupCreated (urutan argumen sama dengan deklarasi event)
    ///      Tes: forge test --mt createGroup
    function createGroup(
        uint8 size,
        uint256 contribution,
        uint256 minCollateral,
        uint32 period,
        uint32 revealWindow,
        uint16 feeBps,
        uint16 coverageBps
    ) external returns (uint256 groupId) {
        if (
            size < MIN_MEMBERS || size > MAX_MEMBERS || contribution == 0 || minCollateral < contribution
                || period < MIN_PERIOD || period > MAX_PHASE || revealWindow < MIN_REVEAL_WINDOW
                || revealWindow > MAX_PHASE || feeBps > MAX_FEE_BPS || coverageBps < minCoverageBps(size)
                || coverageBps > BPS
        ) revert InvalidParams();

        groupId = ++groupCount;
        Group storage g = _groups[groupId];
        g.creator = msg.sender;
        g.size = size;
        g.feeBps = feeBps;
        g.coverageBps = coverageBps;
        g.status = Status.Open;
        g.contribution = contribution;
        g.minCollateral = minCollateral;
        g.period = period;
        g.revealWindow = revealWindow;

        emit GroupCreated(
            groupId, msg.sender, size, contribution, minCollateral, period, revealWindow, feeBps, coverageBps
        );
    }

    /// @notice TUGAS 3 (sedang). Anggota bergabung dan mengunci jaminan.
    /// @dev Langkah:
    ///      1. status harus Open (WrongStatus), belum joined (AlreadyJoined),
    ///         anggota belum penuh (GroupFull), collateral >= minCollateral (CollateralTooLow)
    ///      2. tandai joined, simpan collateral, push alamat ke g.members
    ///      3. tarik token: token.safeTransferFrom(msg.sender, address(this), collateral)
    ///      4. emit Joined
    ///      5. kalau anggota sudah penuh: status = Active, round = 1, unwonActive = size,
    ///         panggil _setDeadlines(g), emit GroupStarted
    ///      Catatan: ubah storage DULU, baru transfer token (pola checks-effects-interactions).
    ///      Tes: forge test --mt join
    function join(uint256 groupId, uint256 collateral) external nonReentrant {
        Group storage g = _groups[groupId];
        Member storage m = _members[groupId][msg.sender];
        if (g.status != Status.Open) revert WrongStatus();
        if (m.joined) revert AlreadyJoined();
        if (g.members.length >= g.size) revert GroupFull();
        if (collateral < g.minCollateral) revert CollateralTooLow();

        m.joined = true;
        m.collateral = collateral;
        g.members.push(msg.sender);

        bool full = g.members.length == g.size;
        if (full) {
            g.status = Status.Active;
            g.round = 1;
            g.unwonActive = g.size;
            _setDeadlines(g);
        }

        _pull(collateral);
        emit Joined(groupId, msg.sender, collateral);
        if (full) emit GroupStarted(groupId, g.contributeDeadline, g.revealDeadline);
    }

    /// @notice Keluar dari grup yang belum mulai dan mengambil kembali jaminan.
    /// @dev Tanpa fungsi ini, jaminan terkunci selamanya kalau grup tidak pernah penuh,
    ///      karena withdraw hanya berlaku saat Completed dan tidak ada admin.
    function leave(uint256 groupId) external nonReentrant {
        Group storage g = _groups[groupId];
        Member storage m = _members[groupId][msg.sender];
        if (g.status != Status.Open) revert WrongStatus();
        if (!m.joined) revert NotMember();

        uint256 amount = m.collateral;
        uint256 last = g.members.length - 1;
        for (uint256 i; i <= last; ++i) {
            if (g.members[i] == msg.sender) {
                g.members[i] = g.members[last];
                break;
            }
        }
        g.members.pop();
        delete _members[groupId][msg.sender];

        token.safeTransfer(msg.sender, amount);
        emit Left(groupId, msg.sender, amount);
    }

    /// @notice TUGAS 4 (sedang). Anggota menyetor untuk putaran berjalan.
    /// @dev Langkah:
    ///      1. status Active (WrongStatus), joined (NotMember), tidak expelled (MemberExpelled),
    ///         block.timestamp <= contributeDeadline (TooLate), belum bayar putaran ini (AlreadyPaid)
    ///      2. kalau BELUM menang: commitment wajib != 0 (MissingCommitment), simpan commitment
    ///         dan commitRound = round. Kalau sudah menang, commitment diabaikan.
    ///      3. lastPaidRound = round, pot += contribution
    ///      4. tarik token sebesar contribution, emit Contributed
    ///      Tes: forge test --mt contribute
    function contribute(uint256 groupId, bytes32 commitment) external nonReentrant {
        Group storage g = _groups[groupId];
        Member storage m = _members[groupId][msg.sender];
        if (g.status != Status.Active) revert WrongStatus();
        if (!m.joined) revert NotMember();
        if (m.expelled) revert MemberExpelled();
        if (block.timestamp > g.contributeDeadline) revert TooLate();
        if (m.lastPaidRound == g.round) revert AlreadyPaid();

        // yang antre boleh menyetor lagi supaya utangnya tidak bertambah, tapi tidak ikut mengocok
        if (!m.won && m.deferredRound == 0) {
            if (commitment == bytes32(0)) revert MissingCommitment();
            m.commitment = commitment;
            m.commitRound = g.round;
        }

        m.lastPaidRound = g.round;
        g.pot += g.contribution;

        _pull(g.contribution);
        emit Contributed(groupId, g.round, msg.sender);
    }

    /// @notice TUGAS 5 (sedang). Anggota membuka angka rahasianya (kocok bareng).
    /// @dev Langkah:
    ///      1. status Active (WrongStatus)
    ///      2. waktunya harus SETELAH contributeDeadline (TooEarly) dan paling lambat revealDeadline (TooLate)
    ///      3. anggota harus joined, belum menang, tidak expelled, dan commitRound == round (NotCandidate)
    ///      4. belum pernah buka di putaran ini (AlreadyRevealed)
    ///      5. computeCommitment(secret, msg.sender, groupId, round) harus sama dengan commitment (BadReveal)
    ///      6. revealedRound = round, g.seed ^= keccak256(abi.encodePacked(secret, msg.sender)), emit Revealed.
    ///         XOR membuat hasil tidak bergantung pada urutan buka, dan alamat mencegah rahasia yang sama saling menghapus
    ///      Tes: forge test --mt reveal
    function reveal(uint256 groupId, bytes32 secret) external {
        Group storage g = _groups[groupId];
        Member storage m = _members[groupId][msg.sender];
        if (g.status != Status.Active) revert WrongStatus();
        if (block.timestamp <= g.contributeDeadline) revert TooEarly();
        if (block.timestamp > g.revealDeadline) revert TooLate();
        if (!m.joined || m.won || m.expelled || m.deferredRound != 0 || m.commitRound != g.round) revert NotCandidate();
        if (m.revealedRound == g.round) revert AlreadyRevealed();
        if (computeCommitment(secret, msg.sender, groupId, g.round) != m.commitment) revert BadReveal();

        m.revealedRound = g.round;
        g.seed ^= keccak256(abi.encodePacked(secret, msg.sender));
        emit Revealed(groupId, g.round, msg.sender);
    }

    /// @notice TUGAS 7 (paling sulit, kerjakan setelah TUGAS 6). Undian dan pembayaran pot.
    /// @dev Langkah:
    ///      1. status Active (WrongStatus), block.timestamp > revealDeadline (TooEarly)
    ///      2. panggil _settleDues(groupId, g, round)
    ///      3. kumpulkan kandidat: anggota belum menang, tidak expelled, revealedRound == round
    ///      4. kalau kandidat kosong: pakai semua anggota belum menang dan tidak expelled, dengan
    ///         seed = keccak256(abi.encodePacked(blockhash(block.number - 1), groupId, round)),
    ///         dan tandai fallbackSeed = true
    ///      5. kalau tetap kosong: panggil _finish(groupId, g) lalu return
    ///      6. pemenang = kandidat[uint256(keccak256(abi.encode(seed))) % jumlahKandidat]. Seed hasil XOR di-hash
    ///         sekali lagi, supaya bit rendahnya tidak bisa disiapkan lewat percobaan hash sebelum menyetor
    ///      7. fee = pot * feeBps / BPS, payout = pot - fee
    ///      8. unwonActive -= 1, lalu h = computeWithholding(unwonActive, contribution, collateral pemenang,
    ///         coverageBps grup), dan kalau h > payout maka h = payout
    ///      9. pemenang: won = true, wonRound = round, withheld += h. Reset pot = 0 dan seed = 0
    ///      10. catat payout - h di claimable pemenang (pola tarik), transfer fee ke msg.sender (kalau > 0)
    ///      11. emit Drawn(groupId, round, pemenang, payout - h, h, fee, msg.sender, fallbackSeed)
    ///      12. kalau unwonActive == 0: _finish. Kalau tidak: round + 1, _setDeadlines, emit NextRound
    ///      Tes: forge test --mt "draw|earlyWinner|preWinDefaulter|fullCycle", lalu forge test (semua, termasuk invariant)
    function draw(uint256 groupId) external nonReentrant {
        Group storage g = _groups[groupId];
        if (g.status != Status.Active) revert WrongStatus();
        if (block.timestamp <= g.revealDeadline) revert TooEarly();

        uint8 round = g.round;
        uint256[] memory shortfalls = _settleDues(groupId, g, round);

        (address winner, bool fallbackSeed) = _pickWinner(groupId, g, round);
        if (winner == address(0)) {
            _finish(groupId, g);
            return;
        }

        _recordShortfalls(groupId, g, winner, shortfalls);
        if (!fallbackSeed) _fineNonRevealers(groupId, g, round, winner);
        _payWinner(groupId, g, round, winner, fallbackSeed);
    }

    /// @notice Pemenang menarik hadiahnya, kapan saja setelah menang.
    /// @dev Pola tarik: kalau token memblokir pemenang, hanya penarikan dia yang gagal, grup tetap berjalan.
    function claim(uint256 groupId) external nonReentrant {
        Member storage m = _members[groupId][msg.sender];
        // hadiah yang antre atau berutang menunggu pelunasan saat grup selesai
        if ((m.deferredRound != 0 || m.debt > 0) && _groups[groupId].status != Status.Completed) revert WrongStatus();
        uint256 amount = m.claimable;
        if (amount == 0) revert NothingToWithdraw();

        m.claimable = 0;
        token.safeTransfer(msg.sender, amount);
        emit Claimed(groupId, msg.sender, amount);
    }

    /// @notice TUGAS 8 (mudah). Ambil sisa jaminan, tahanan, dan hadiah yang belum diklaim setelah arisan selesai.
    /// @dev Langkah:
    ///      1. status Completed (WrongStatus), joined (NotMember)
    ///      2. amount = collateral + withheld + claimable, harus > 0 (NothingToWithdraw)
    ///      3. nolkan keduanya DULU, baru transfer amount, emit Withdrawn
    ///      Tes: forge test --mt withdraw
    function withdraw(uint256 groupId) external nonReentrant {
        Group storage g = _groups[groupId];
        Member storage m = _members[groupId][msg.sender];
        if (g.status != Status.Completed) revert WrongStatus();
        if (!m.joined) revert NotMember();

        uint256 amount = m.collateral + m.withheld + m.claimable;
        if (amount == 0) revert NothingToWithdraw();

        m.collateral = 0;
        m.withheld = 0;
        m.claimable = 0;
        token.safeTransfer(msg.sender, amount);
        emit Withdrawn(groupId, msg.sender, amount);
    }

    // ================================================================ view (sudah jadi)

    function getGroup(uint256 groupId)
        external
        view
        returns (
            address creator,
            uint8 size,
            uint8 round,
            uint8 unwonActive,
            uint16 feeBps,
            Status status,
            uint256 contribution,
            uint256 minCollateral,
            uint64 contributeDeadline,
            uint64 revealDeadline,
            uint256 pot
        )
    {
        Group storage g = _groups[groupId];
        return (
            g.creator,
            g.size,
            g.round,
            g.unwonActive,
            g.feeBps,
            g.status,
            g.contribution,
            g.minCollateral,
            g.contributeDeadline,
            g.revealDeadline,
            g.pot
        );
    }

    /// @notice Coverage terkecil per ukuran grup, supaya memegang banyak alamat tidak menguntungkan
    ///         pada denda tidak membuka amplop sebesar 1 setoran. Dihitung oleh script/simulasi_denda.py --tabel.
    function minCoverageBps(uint256 size) public pure returns (uint256) {
        if (size < MIN_MEMBERS || size > MAX_MEMBERS) return BPS;
        uint16[18] memory table = [
            5000, 5800, 6400, 6900, 7300, 7600, 7900, 8100, 8300, 8400, 8500, 8600, 8700, 8800, 8900, 8900, 9000, 9100
        ];
        return table[size - MIN_MEMBERS];
    }

    function getDeferredCount(uint256 groupId) external view returns (uint8) {
        return _groups[groupId].deferredCount;
    }

    function getUncoveredDebt(uint256 groupId) external view returns (uint256) {
        return _groups[groupId].uncoveredDebt;
    }

    function getCoverageBps(uint256 groupId) external view returns (uint16) {
        return _groups[groupId].coverageBps;
    }

    function getMembers(uint256 groupId) external view returns (address[] memory) {
        return _groups[groupId].members;
    }

    function getMember(uint256 groupId, address account) external view returns (Member memory) {
        return _members[groupId][account];
    }

    /// @notice Semua uang yang seharusnya dipegang kontrak untuk satu grup.
    function groupLiabilities(uint256 groupId) public view returns (uint256 total) {
        Group storage g = _groups[groupId];
        total = g.pot;
        for (uint256 i; i < g.members.length; ++i) {
            Member storage m = _members[groupId][g.members[i]];
            total += m.collateral + m.withheld + m.claimable; // debt dan credit bukan uang, jadi tidak dihitung
        }
    }

    /// @notice Berapa putaran lagi yang setorannya harus dijamin tahanan dan jaminan anggota ini
    ///         (termasuk putaran berjalan jika belum bayar).
    /// @dev Anggota yang antre mengembalikan 0: jaminannya sudah habis, jadi setoran yang ia lewatkan
    ///      dicatat di debt dan dilunasi dari hadiahnya. Nilai 0 bukan berarti ia tidak punya kewajiban.
    function owedRounds(uint256 groupId, address account) public view returns (uint256) {
        Group storage g = _groups[groupId];
        Member storage m = _members[groupId][account];
        if (g.status != Status.Active || !m.joined || m.expelled || m.deferredRound != 0) return 0;
        uint256 r = g.unwonActive;
        if (m.lastPaidRound == g.round && r > 0) r -= 1;
        return r;
    }

    // ================================================================ internal

    /// @dev Menolak token yang memotong biaya, supaya uang yang dicatat sama dengan uang yang benar-benar masuk.
    function _pull(uint256 amount) internal {
        uint256 balanceBefore = token.balanceOf(address(this));
        token.safeTransferFrom(msg.sender, address(this), amount);
        if (token.balanceOf(address(this)) < balanceBefore + amount) revert TransferShortfall();
    }

    function _setDeadlines(Group storage g) internal {
        g.contributeDeadline = uint64(block.timestamp) + g.period;
        g.revealDeadline = g.contributeDeadline + g.revealWindow;
    }

    /// @notice TUGAS 6 (sulit). Tutup setoran yang belum dibayar di putaran ini.
    /// @dev Untuk setiap anggota yang tidak expelled dan lastPaidRound != round:
    ///      1. ambil dari withheld dulu: fromWithheld = min(withheld, contribution)
    ///      2. sisa due = contribution - fromWithheld
    ///      3. kalau due > 0: missCount += 1, lalu ambil dari collateral
    ///      4. kalau collateral kurang dan anggota belum menang: masuk antrean terakhir selama antrean
    ///         belum penuh (size / 2). Kalau penuh: expelled, unwonActive -= 1, pot += yang diambil,
    ///         lastPaidRound = round, emit Expelled, lanjut ke anggota berikutnya (continue)
    ///      5. lastPaidRound = round, pot += fromWithheld + fromCollateral, emit DueCovered
    ///      Kenapa withheld dulu? Karena tahanan H memang disiapkan untuk membayar setoran pemenang.
    ///      Ini bukan "telat bayar", jadi missCount hanya naik kalau sampai menyentuh jaminan.
    /// @return shortfalls kekurangan setoran yang menjadi utang, sejajar dengan g.members
    function _settleDues(uint256 groupId, Group storage g, uint8 round) internal returns (uint256[] memory shortfalls) {
        uint256 c = g.contribution;
        shortfalls = new uint256[](g.members.length);
        for (uint256 i; i < g.members.length; ++i) {
            address account = g.members[i];
            Member storage m = _members[groupId][account];
            if (m.expelled || m.lastPaidRound == round) continue;

            uint256 fromWithheld = m.withheld < c ? m.withheld : c;
            m.withheld -= fromWithheld;

            uint256 due = c - fromWithheld;
            uint256 fromCollateral;
            if (due > 0) {
                m.missCount += 1;
                fromCollateral = m.collateral < due ? m.collateral : due;
                m.collateral -= fromCollateral;

                if (fromCollateral < due) {
                    if (!m.won && m.deferredRound == 0) {
                        if (g.deferredCount >= g.size / 2) {
                            uint256 forfeited = fromWithheld + fromCollateral;
                            m.expelled = true;
                            g.unwonActive -= 1;
                            g.pot += forfeited;
                            m.lastPaidRound = round;
                            emit Expelled(groupId, round, account, forfeited);
                            continue;
                        }
                        m.deferredRound = round;
                        g.deferredCount += 1;
                        emit Deferred(groupId, round, account);
                    }
                    // termasuk pemenang biasa yang tahanan dan jaminannya habis: menjadi utangnya, dipotong dari piutangnya
                    shortfalls[i] = due - fromCollateral;
                }
            }

            m.lastPaidRound = round;
            g.pot += fromWithheld + fromCollateral;
            emit DueCovered(groupId, round, account, fromWithheld, fromCollateral);
        }
    }

    /// @dev Urutan: yang membuka amplop, lalu cadangan blockhash, lalu antrean. Yang antre tidak pernah ikut undian.
    function _pickWinner(uint256 groupId, Group storage g, uint8 round)
        internal
        view
        returns (address winner, bool fallbackSeed)
    {
        (address[] memory candidates, uint256 count) = _collectCandidates(groupId, g, round, true);
        if (count > 0) return (candidates[uint256(keccak256(abi.encode(g.seed))) % count], false);

        (candidates, count) = _collectCandidates(groupId, g, round, false);
        if (count > 0) {
            bytes32 seed = keccak256(abi.encodePacked(blockhash(block.number - 1), groupId, round));
            return (candidates[uint256(seed) % count], true);
        }

        return (_nextInQueue(groupId, g), false);
    }

    /// @dev Yang paling dulu antre menang lebih dulu. Kalau sama, urutan bergabung.
    function _nextInQueue(uint256 groupId, Group storage g) internal view returns (address next) {
        uint8 earliest = type(uint8).max;
        for (uint256 i; i < g.members.length; ++i) {
            Member storage m = _members[groupId][g.members[i]];
            if (m.won || m.expelled || m.deferredRound == 0 || m.deferredRound >= earliest) continue;
            earliest = m.deferredRound;
            next = g.members[i];
        }
    }

    /// @dev Setoran yang tidak tertutup membuat pot pemenang menyusut, jadi menjadi piutang pemenang itu.
    function _recordShortfalls(uint256 groupId, Group storage g, address winner, uint256[] memory shortfalls) internal {
        uint256 total;
        for (uint256 i; i < shortfalls.length; ++i) {
            if (shortfalls[i] == 0 || g.members[i] == winner) continue;
            _members[groupId][g.members[i]].debt += shortfalls[i];
            total += shortfalls[i];
        }
        _members[groupId][winner].credit += total;
    }

    /// @dev Grup dengan coverage di bawah 100%: yang menyerahkan amplop tapi tidak membukanya didenda 1 setoran.
    ///      Denda diambil dari jaminan, kekurangannya menjadi utang. Pemenang putaran ini tidak ikut menerima,
    ///      supaya penyerang tidak mendapat kembali denda alamat keduanya saat alamat pertamanya menang.
    ///      Denda batal kalau yang membuka lebih sedikit dari yang menahan, supaya denda korban yang lupa massal tidak
    ///      bisa dipanen alamat lain penyerang. Juga batal kalau tidak ada penerima.
    function _fineNonRevealers(uint256 groupId, Group storage g, uint8 round, address winner) internal {
        if (g.coverageBps == BPS) return;

        bool[] memory fined = _findNonRevealers(groupId, g, round);
        uint256 receivers;
        uint256 opened;
        uint256 withheld;
        for (uint256 i; i < fined.length; ++i) {
            Member storage m = _members[groupId][g.members[i]];
            if (fined[i]) withheld++;
            else if (m.revealedRound == round) opened++;
            if (_receivesFine(m, fined[i], g.members[i] == winner)) receivers++;
        }
        if (opened < withheld || receivers == 0) return;

        (uint256 collected, uint256 owed) = _chargeRevealFines(groupId, g, round, fined);
        if (collected + owed > 0) _shareRevealFines(groupId, g, winner, fined, collected, owed, receivers);
    }

    function _findNonRevealers(uint256 groupId, Group storage g, uint8 round) internal view returns (bool[] memory fined) {
        fined = new bool[](g.members.length);
        for (uint256 i; i < fined.length; ++i) {
            Member storage m = _members[groupId][g.members[i]];
            fined[i] = !m.won && !m.expelled && m.deferredRound == 0 && m.commitRound == round && m.revealedRound != round;
        }
    }

    function _chargeRevealFines(uint256 groupId, Group storage g, uint8 round, bool[] memory fined)
        internal
        returns (uint256 collected, uint256 owed)
    {
        for (uint256 i; i < fined.length; ++i) {
            if (!fined[i]) continue;
            Member storage m = _members[groupId][g.members[i]];
            uint256 fromCollateral = m.collateral < g.contribution ? m.collateral : g.contribution;
            uint256 toDebt = g.contribution - fromCollateral;
            m.collateral -= fromCollateral;
            m.debt += toDebt;
            collected += fromCollateral;
            owed += toDebt;
            emit RevealFined(groupId, round, g.members[i], fromCollateral, toDebt);
        }
    }

    function _shareRevealFines(
        uint256 groupId,
        Group storage g,
        address winner,
        bool[] memory fined,
        uint256 collected,
        uint256 owed,
        uint256 receivers
    ) internal {
        // penerima terakhir mengambil sisa pembagian supaya tidak ada yang tertinggal
        for (uint256 i; i < fined.length; ++i) {
            Member storage m = _members[groupId][g.members[i]];
            if (!_receivesFine(m, fined[i], g.members[i] == winner)) continue;
            uint256 collectedShare = collected / receivers;
            uint256 owedShare = owed / receivers;
            m.collateral += collectedShare;
            m.credit += owedShare;
            collected -= collectedShare;
            owed -= owedShare;
            receivers--;
        }
    }

    function _receivesFine(Member storage m, bool fined, bool isWinner) internal view returns (bool) {
        return !fined && !isWinner && !m.expelled;
    }

    /// @dev Melunasi semua utang saat grup selesai. Uang dikumpulkan dari yang berutang, utang dan piutang orang
    ///      yang sama saling menghapus, lalu pemilik piutang dibayar. Denda antrean ditagih paling akhir.
    function _settleDebts(uint256 groupId, Group storage g) internal {
        uint256 length = g.members.length;
        uint256[] memory credits = new uint256[](length);
        uint256 pool;
        uint256 uncovered;
        uint256 totalCredit;
        for (uint256 i; i < length; ++i) {
            Member storage m = _members[groupId][g.members[i]];
            uint256 remaining = m.debt - _takeFunds(m, m.debt);
            pool += m.debt - remaining;
            uint256 netted = remaining < m.credit ? remaining : m.credit;
            uncovered += remaining - netted;
            credits[i] = m.credit;
            m.credit -= netted;
            m.debt = 0;
            totalCredit += m.credit;
        }

        uint256 paid;
        address firstCreditor;
        for (uint256 i; i < length; ++i) {
            Member storage m = _members[groupId][g.members[i]];
            if (m.credit == 0) continue;
            uint256 share = totalCredit == pool ? m.credit : m.credit * pool / totalCredit;
            m.claimable += share;
            paid += share;
            m.credit = 0;
            if (firstCreditor == address(0)) firstCreditor = g.members[i];
        }
        if (pool > paid) _members[groupId][firstCreditor].claimable += pool - paid;

        g.uncoveredDebt = uncovered;
        uint256 fines = _collectQueueFines(groupId, g, credits);
        emit DebtsSettled(groupId, pool, uncovered, fines);
    }

    /// @dev Mengambil uang dari sisa dana anggota, urutan: hadiah, tahanan, jaminan.
    function _takeFunds(Member storage m, uint256 amount) internal returns (uint256 taken) {
        uint256 part = m.claimable < amount ? m.claimable : amount;
        m.claimable -= part;
        taken = part;
        part = m.withheld < amount - taken ? m.withheld : amount - taken;
        m.withheld -= part;
        taken += part;
        part = m.collateral < amount - taken ? m.collateral : amount - taken;
        m.collateral -= part;
        taken += part;
    }

    /// @dev Denda dibagi sebanding piutang, ke anggota yang menanggung. Kalau tidak ada yang menanggung,
    ///      dibagi rata ke anggota yang tidak antre dan tidak dikeluarkan. Denda tidak melebihi sisa dana.
    function _collectQueueFines(uint256 groupId, Group storage g, uint256[] memory credits)
        internal
        returns (uint256 fines)
    {
        uint256 length = g.members.length;
        uint256 totalWeight;
        for (uint256 i; i < length; ++i) {
            totalWeight += credits[i];
        }
        bool equalSplit = totalWeight == 0;
        if (equalSplit) {
            for (uint256 i; i < length; ++i) {
                Member storage m = _members[groupId][g.members[i]];
                if (m.deferredRound == 0 && !m.expelled) {
                    credits[i] = 1;
                    totalWeight++;
                }
            }
        }
        if (totalWeight == 0) return 0;

        for (uint256 i; i < length; ++i) {
            Member storage m = _members[groupId][g.members[i]];
            if (m.deferredRound == 0) continue;
            fines += _takeFunds(m, uint256(m.missCount) * g.contribution * MISS_FINE_BPS / BPS);
        }

        uint256 given;
        address first;
        for (uint256 i; i < length; ++i) {
            if (credits[i] == 0) continue;
            uint256 share = fines * credits[i] / totalWeight;
            _members[groupId][g.members[i]].claimable += share;
            given += share;
            if (first == address(0)) first = g.members[i];
        }
        if (fines > given) _members[groupId][first].claimable += fines - given;
    }

    /// @dev Anggota yang belum menang dan tidak dikeluarkan. Kalau onlyRevealed, hanya yang sudah membuka angka.
    function _collectCandidates(uint256 groupId, Group storage g, uint8 round, bool onlyRevealed)
        internal
        view
        returns (address[] memory candidates, uint256 count)
    {
        candidates = new address[](g.members.length);
        for (uint256 i; i < g.members.length; ++i) {
            Member storage m = _members[groupId][g.members[i]];
            if (m.won || m.expelled || m.deferredRound != 0) continue;
            if (onlyRevealed && m.revealedRound != round) continue;
            candidates[count++] = g.members[i];
        }
    }

    /// @dev Hadiah hanya dicatat, pemenang menariknya lewat claim. Fee tetap dikirim langsung karena
    ///      penerimanya pemanggil sendiri: kalau pemanggil diblokir, orang lain masih bisa memanggil draw.
    function _payWinner(uint256 groupId, Group storage g, uint8 round, address winner, bool fallbackSeed) internal {
        Member storage w = _members[groupId][winner];
        uint256 fee = g.pot * g.feeBps / BPS;
        uint256 payout = g.pot - fee;

        g.unwonActive -= 1;
        uint256 h = computeWithholding(g.unwonActive, g.contribution, w.collateral, g.coverageBps);
        if (h > payout) h = payout;

        w.won = true;
        w.wonRound = round;
        w.withheld += h;
        w.claimable += payout - h;
        g.pot = 0;
        g.seed = 0;
        emit Drawn(groupId, round, winner, payout - h, h, fee, msg.sender, fallbackSeed);

        if (g.unwonActive == 0) {
            _finish(groupId, g);
        } else {
            g.round = round + 1;
            _setDeadlines(g);
            emit NextRound(groupId, g.round, g.contributeDeadline, g.revealDeadline);
        }

        if (fee > 0) token.safeTransfer(msg.sender, fee);
    }

    /// @dev Sudah jadi. Menutup grup. Kalau masih ada pot tanpa pemenang (kasus langka setelah
    ///      anggota dikeluarkan), pot dibagi rata ke anggota yang tidak dikeluarkan lewat jaminannya.
    function _finish(uint256 groupId, Group storage g) internal {
        g.status = Status.Completed;
        if (g.pot > 0) {
            uint256 active;
            for (uint256 i; i < g.members.length; ++i) {
                if (!_members[groupId][g.members[i]].expelled) active++;
            }
            if (active > 0) {
                uint256 share = g.pot / active;
                uint256 dust = g.pot - share * active;
                bool dustGiven;
                for (uint256 i; i < g.members.length; ++i) {
                    Member storage m = _members[groupId][g.members[i]];
                    if (m.expelled) continue;
                    m.collateral += share;
                    if (!dustGiven) {
                        m.collateral += dust;
                        dustGiven = true;
                    }
                }
                g.pot = 0;
            }
        }
        _settleDebts(groupId, g);
        emit GroupCompleted(groupId);
    }
}
