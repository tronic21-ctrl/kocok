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
    uint256 public constant MIN_COVERAGE_BPS = 5_000; // tutupan minimal 50% dari sisa utang pemenang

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
        Status status;
        uint256 contribution; // c
        uint256 minCollateral; // batas bawah jaminan gabung
        uint32 period; // lama fase setor (detik)
        uint32 revealWindow; // lama fase buka angka (detik)
        uint64 contributeDeadline;
        uint64 revealDeadline;
        uint256 pot; // uang terkumpul di putaran berjalan
        bytes32 seed; // gabungan angka rahasia yang sudah dibuka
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
        uint16 missCount;
        uint256 collateral; // g yang tersisa
        uint256 withheld; // H yang tersisa
        uint256 claimable; // hadiah yang bisa ditarik pemenang lewat claim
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

    constructor(IERC20 token_) {
        token = token_;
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
    ///         minCollateral < contribution, period == 0, revealWindow == 0, feeBps > MAX_FEE_BPS,
    ///         coverageBps < MIN_COVERAGE_BPS atau coverageBps > BPS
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
                || period == 0 || revealWindow == 0 || feeBps > MAX_FEE_BPS || coverageBps < MIN_COVERAGE_BPS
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

        token.safeTransferFrom(msg.sender, address(this), collateral);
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

        if (!m.won) {
            if (commitment == bytes32(0)) revert MissingCommitment();
            m.commitment = commitment;
            m.commitRound = g.round;
        }

        m.lastPaidRound = g.round;
        g.pot += g.contribution;

        token.safeTransferFrom(msg.sender, address(this), g.contribution);
        emit Contributed(groupId, g.round, msg.sender);
    }

    /// @notice TUGAS 5 (sedang). Anggota membuka angka rahasianya (kocok bareng).
    /// @dev Langkah:
    ///      1. status Active (WrongStatus)
    ///      2. waktunya harus SETELAH contributeDeadline (TooEarly) dan paling lambat revealDeadline (TooLate)
    ///      3. anggota harus joined, belum menang, tidak expelled, dan commitRound == round (NotCandidate)
    ///      4. belum pernah buka di putaran ini (AlreadyRevealed)
    ///      5. computeCommitment(secret, msg.sender, groupId, round) harus sama dengan commitment (BadReveal)
    ///      6. revealedRound = round, g.seed = keccak256(abi.encodePacked(g.seed, secret)), emit Revealed
    ///      Tes: forge test --mt reveal
    function reveal(uint256 groupId, bytes32 secret) external {
        Group storage g = _groups[groupId];
        Member storage m = _members[groupId][msg.sender];
        if (g.status != Status.Active) revert WrongStatus();
        if (block.timestamp <= g.contributeDeadline) revert TooEarly();
        if (block.timestamp > g.revealDeadline) revert TooLate();
        if (!m.joined || m.won || m.expelled || m.commitRound != g.round) revert NotCandidate();
        if (m.revealedRound == g.round) revert AlreadyRevealed();
        if (computeCommitment(secret, msg.sender, groupId, g.round) != m.commitment) revert BadReveal();

        m.revealedRound = g.round;
        g.seed = keccak256(abi.encodePacked(g.seed, secret));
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
    ///      6. pemenang = kandidat[uint256(seed) % jumlahKandidat]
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
        _settleDues(groupId, g, round);

        (address[] memory candidates, uint256 count) = _collectCandidates(groupId, g, round, true);
        bytes32 seed = g.seed;
        bool fallbackSeed;
        if (count == 0) {
            (candidates, count) = _collectCandidates(groupId, g, round, false);
            seed = keccak256(abi.encodePacked(blockhash(block.number - 1), groupId, round));
            fallbackSeed = true;
        }
        if (count == 0) {
            _finish(groupId, g);
            return;
        }

        _payWinner(groupId, g, round, candidates[uint256(seed) % count], fallbackSeed);
    }

    /// @notice Pemenang menarik hadiahnya, kapan saja setelah menang.
    /// @dev Pola tarik: kalau token memblokir pemenang, hanya penarikan dia yang gagal, grup tetap berjalan.
    function claim(uint256 groupId) external nonReentrant {
        Member storage m = _members[groupId][msg.sender];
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
            total += m.collateral + m.withheld + m.claimable;
        }
    }

    /// @notice Berapa putaran lagi yang masih harus dibayar anggota (termasuk putaran berjalan jika belum bayar).
    function owedRounds(uint256 groupId, address account) public view returns (uint256) {
        Group storage g = _groups[groupId];
        Member storage m = _members[groupId][account];
        if (g.status != Status.Active || !m.joined || m.expelled) return 0;
        uint256 r = g.unwonActive;
        if (m.lastPaidRound == g.round && r > 0) r -= 1;
        return r;
    }

    // ================================================================ internal

    function _setDeadlines(Group storage g) internal {
        g.contributeDeadline = uint64(block.timestamp) + g.period;
        g.revealDeadline = g.contributeDeadline + g.revealWindow;
    }

    /// @notice TUGAS 6 (sulit). Tutup setoran yang belum dibayar di putaran ini.
    /// @dev Untuk setiap anggota yang tidak expelled dan lastPaidRound != round:
    ///      1. ambil dari withheld dulu: fromWithheld = min(withheld, contribution)
    ///      2. sisa due = contribution - fromWithheld
    ///      3. kalau due > 0: missCount += 1, lalu ambil dari collateral
    ///         - kalau collateral cukup: fromCollateral = due
    ///         - kalau tidak cukup: ambil semua collateral. Kalau anggota BELUM menang:
    ///           expelled = true, unwonActive -= 1, pot += yang diambil, lastPaidRound = round,
    ///           emit Expelled, lanjut ke anggota berikutnya (continue)
    ///      4. lastPaidRound = round, pot += fromWithheld + fromCollateral, emit DueCovered
    ///      Kenapa withheld dulu? Karena tahanan H memang disiapkan untuk membayar setoran pemenang.
    ///      Ini bukan "telat bayar", jadi missCount hanya naik kalau sampai menyentuh jaminan.
    ///      Tes: belum bisa dites sendiri karena dipanggil dari draw. Dites bersama TUGAS 7.
    function _settleDues(uint256 groupId, Group storage g, uint8 round) internal {
        uint256 c = g.contribution;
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

                if (fromCollateral < due && !m.won) {
                    uint256 forfeited = fromWithheld + fromCollateral;
                    m.expelled = true;
                    g.unwonActive -= 1;
                    g.pot += forfeited;
                    m.lastPaidRound = round;
                    emit Expelled(groupId, round, account, forfeited);
                    continue;
                }
            }

            m.lastPaidRound = round;
            g.pot += fromWithheld + fromCollateral;
            emit DueCovered(groupId, round, account, fromWithheld, fromCollateral);
        }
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
            if (m.won || m.expelled) continue;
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
        emit GroupCompleted(groupId);
    }
}
