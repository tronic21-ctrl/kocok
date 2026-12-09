# Kocok

Kocok is an on-chain arisan (a rotating savings group) on QIE. A smart contract holds the contributions and the
collateral, so the organizer never holds the money. Built for QIE Mainnet Hackathon 3.0.

- App on QIE Mainnet: https://kocokarisan-mainnet.vercel.app
- App on QIE testnet (test tokens): https://kocokarisan.vercel.app

Indonesian working guide: [README.id.md](README.id.md). Most files in `docs/`, the specification
([SPEC.md](SPEC.md)), and the code comments are in Indonesian. The app and the landing page are in Indonesian and
English. The Telegram bot is in Indonesian only.

## The problem

In an arisan, every member contributes the same amount each round and one member takes the collected money, until
everyone has had a turn. It depends on trust in three places:

- One person usually holds all the money and can disappear with it.
- A member who wins early can stop contributing, and the members still waiting carry the loss.
- Nobody can prove that the draw was fair.

## Where the randomness comes from

No oracle: the members who have not won yet make the random number together (`src/Kocok.sol`).

1. **Seal.** With the contribution, each member sends `keccak256(secret, own address, groupId, round)` (`contribute`).
   The app makes the secret by hashing the member's EIP-712 wallet signature over the group, round and deadline
   (`frontend/src/logika/amplop.ts`), so the same wallet can recreate it and nobody else knows it in advance.
2. **Open.** After the contribute deadline the member sends the secret (`reveal`). The contract rejects it unless it
   hashes to the sealed commitment, then mixes it in with `seed ^= keccak256(secret, address)`. Order does not matter.
3. **Pick.** `draw` lists only the members who opened this round and picks `candidates[keccak256(seed) % count]`.
4. **Fallback.** Only if no candidate opened, the seed is `keccak256(blockhash(block.number - 1), groupId, round)`. On
   QIE `blockhash` is 0 inside transactions (measured with the verified [UjiBlockhash](#deployments) test contract, see
   [docs/bukti-blockhash.md](docs/bukti-blockhash.md)), so anyone can compute this result in advance. `Drawn` marks it
   with `fallbackSeed = true`.

**Limits.** Opened secrets are public, so the last member to open can compute both outcomes and choose not to open.
That changes which *other* member wins; it cannot make them win or move money. One person with two wallets can use
the same choice to steer the turn to their other wallet. What bounds it: at 100% coverage (recommended) an early turn
pays no extra money; below 100%, an unopened envelope is fined one contribution and the minimum coverage per group size
is set so two wallets do not profit. Three or more wallets can, an open risk. Details: [SPEC.md](SPEC.md#kocok-bareng).

## How it works

### Architecture

```mermaid
flowchart TB
    member["Group members<br/>each with their own wallet"]
    site["Frontend on Vercel<br/>kocokarisan-mainnet.vercel.app"]
    telegram["Telegram bot chat"]

    subgraph chain["QIE Mainnet"]
        kocok["Kocok contract<br/>no admin"]
        qusdc["QUSDC token"]
    end

    subgraph laptop["Developer's laptop, not a 24-hour server"]
        keeper["Keeper<br/>has its own wallet, no special power"]
        service["Telegram service and indexer<br/>holds no key"]
        db[("SQLite<br/>indexed events")]
    end

    member -->|"opens the app"| site
    site -->|"reads group state"| kocok
    site -->|"asks the wallet to sign"| member
    member -->|"join, contribute, reveal,<br/>claim, withdraw"| kocok
    kocok <-->|"moves contributions, collateral,<br/>payouts, draw fees"| qusdc
    keeper -->|"reads deadlines, calls draw<br/>(anyone else can too)"| kocok
    kocok -->|"events"| service
    service <--> db
    service -->|"reminders"| telegram
    telegram --> member
```

The keeper and the Telegram service run on the developer's laptop. When the laptop is off, reminders stop and the draw
waits until the keeper is back or someone else calls `draw` (see [Current status](#current-status)).

### One round

```mermaid
flowchart TD
    join["Join and deposit collateral"] -->|"group is full"| contribute["Contribute and seal an envelope<br/>(commitment, EIP-712 signature)"]
    join -.->|"not full yet"| leave["Can leave with<br/>all collateral"]
    contribute --> open["Open envelopes<br/>(reveal, combined with XOR)"]
    open -->|"deadline passed"| draw{{"draw: did everyone<br/>contribute?"}}
    draw -->|"no"| held["Taken from held funds,<br/>then collateral"]
    held -->|"still short, not won yet,<br/>queue has room"| queue["Moved to the queue,<br/>the rest becomes debt"]
    held -->|"still short, already won<br/>or in the queue"| debt["The rest<br/>becomes debt"]
    held -->|"still short, not won yet,<br/>queue is full"| removed["Removed from the group,<br/>collateral forfeited"]
    draw -->|"yes"| pick{{"Who can win?"}}
    held -->|"covered"| pick
    queue --> pick
    debt --> pick
    removed --> pick
    pick -->|"someone opened"| xor["XOR seed picks among<br/>opened envelopes"]
    pick -->|"nobody opened"| fallback["Fallback method, result<br/>known in advance"]
    pick -->|"only the queue left"| first["First in the queue"]
    pick -->|"nobody left"| finish
    xor --> payout["Payout for the winner<br/>minus draw fee and held funds"]
    fallback --> payout
    first --> payout
    payout -->|"others still waiting"| contribute
    payout -->|"everyone had a turn"| finish["Arisan finished:<br/>debts and penalties settled"]
    finish --> out["Everyone withdraws<br/>what is left"]
```

Members who already had their turn, or are in the queue, contribute without an envelope. A winner who came from the queue or still has debt can withdraw the payout only after the arisan is finished. In groups
with coverage below 100%, a member who sealed an envelope but did not open it can also be fined one contribution.

### Step by step

1. **Join with collateral.** Each member deposits collateral of at least one contribution. If a member misses a
   contribution, the contract takes it from their held funds, then from their collateral.
2. **Contribute and seal an envelope.** Members who have not won yet submit a commitment to a secret number along with
   their contribution. The app derives the secret from an EIP-712 wallet signature, so it can be recreated on another
   device with the same wallet and is not stored on a server.
3. **Open envelopes.** In the open phase, members reveal their secrets. The contract checks each one against its
   commitment and combines them into one seed with XOR.
4. **Draw together.** After the deadline anyone can call `draw`. The winner comes from the members who opened their
   envelope, and the caller receives the draw fee (at most 2% of the collected money, set when the group is created).
5. **Held funds.** Part of the winner's money is held against the contributions they still owe ("running collateral").
   At 100% coverage, the recommended setting, collateral plus held funds cover everything the winner still owes. What
   is left comes back when the arisan is over.
6. **Queue and penalty.** A member who has not won and whose collateral no longer covers a contribution can be moved
   to a queue, win after the others, and have debt and a penalty taken from their payout. If the queue is already full
   (half the group), the member is removed, loses the rest of their collateral, and can no longer win.

Two off-chain programs in `agent/` help the group. They have no special power in the contract:

- **Keeper:** calls `draw` when the deadline passes. It is deterministic and uses no AI. If it is down, anyone can tap
  Draw in the app.
- **Telegram service:** indexes contract events and sends reminders to contribute and open envelopes. Its explanations
  use fixed templates. An AI explainer is optional, and it is off on the mainnet service as checked on 29 November 2026.

The full contract rules are in [SPEC.md](SPEC.md).

## Screenshots

Taken from https://kocokarisan-mainnet.vercel.app on 29 November 2026, without a connected wallet.

![Landing page with the headline "The arisan where no one can run off with the money" and a cup of paper rolls](docs/img/landing-hero.png)

Landing page in English, desktop width.

![Group 1 on mainnet: winner of round 2, time left to contribute, and three members who have all contributed](docs/img/group-status.png)

Mainnet group 1 in round 3: the latest winner, the deadline, and each member's status.

![Group 1 on mainnet: winners of rounds 1 and 2, and the group rules with a contribution of 1 QUSDC](docs/img/group-rules.png)

The same page, further down: the winners of rounds 1 and 2, and the rules every member accepted.

<img src="docs/img/phone-group.png" width="360" alt="Group 1 page on a phone 360 pixels wide, with the winner of round 2 and the Connect wallet button">

The same group on a phone, 360 px wide.

## Deployments

### QIE Mainnet (chain ID 1990)

| What | Address |
|---|---|
| Kocok contract, verified | [`0x1De5501321A6AE82Dc24cd7Aa9F34d2bC2d8bdCe`](https://mainnet.qie.digital/address/0x1De5501321A6AE82Dc24cd7Aa9F34d2bC2d8bdCe) |
| QUSDC token | [`0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5`](https://mainnet.qie.digital/address/0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5) |
| Keeper wallet | [`0xD809C004Dbf70Ac94daA6Ecb913eB1d7BD96Cf80`](https://mainnet.qie.digital/address/0xD809C004Dbf70Ac94daA6Ecb913eB1d7BD96Cf80) |
| Deployer | [`0x01BB06c83bff03357d5C40c767d75Fb44F7747D0`](https://mainnet.qie.digital/address/0x01BB06c83bff03357d5C40c767d75Fb44F7747D0) |
| Deploy transaction | [`0xf81de87a...88819e`](https://mainnet.qie.digital/tx/0xf81de87a6b952773c9e88201e4a067497d273f6187ef529a639803dc3e88819e) (block 12139367) |
| UjiBlockhash, verified | [`0x062435F387d5F238d243fc9d990FdeeF4e987E6B`](https://mainnet.qie.digital/address/0x062435F387d5F238d243fc9d990FdeeF4e987E6B): test contract that proved `blockhash` = 0 on QIE, not part of the app |
| Site | https://kocokarisan-mainnet.vercel.app |

The contribute phase is at least 24 hours and the open phase at least 12 hours. The contract has no admin.

### QIE testnet (chain ID 1983)

| What | Address |
|---|---|
| Kocok contract, verified | [`0x04eaf1d35fb7517D12BE1f72CDE87a3Bc53e785A`](https://testnet.qie.digital/address/0x04eaf1d35fb7517D12BE1f72CDE87a3Bc53e785A) |
| MockQUSDC (test token), verified | [`0x1c39f68Bc1D7eEF1401d6B2581C683Df933814f4`](https://testnet.qie.digital/address/0x1c39f68Bc1D7eEF1401d6B2581C683Df933814f4) |
| Keeper wallet | [`0x1dF1322324d355F8AeFE588ffB659EcD57b57134`](https://testnet.qie.digital/address/0x1dF1322324d355F8AeFE588ffB659EcD57b57134) |
| UjiBlockhash, verified | [`0x5318C69DEEd11B5b518CaC5c6d8b6237136A0754`](https://testnet.qie.digital/address/0x5318C69DEEd11B5b518CaC5c6d8b6237136A0754): test contract that proved `blockhash` = 0 on QIE, not part of the app |
| Site | https://kocokarisan.vercel.app |

## Evidence

Every figure and transaction hash below is recorded in
[docs/mainnet.md, "Bukti grup dari chain"](docs/mainnet.md#bukti-grup-dari-chain), read from the explorer and checked
against the RPC.

### Drawing together: mainnet group 1, round 1

Three members, a contribution of 1 QUSDC, 100% coverage, real QUSDC. All three members contributed with a sealed
envelope and all three opened it before the draw. The `Drawn` event has `fallbackSeed = false`.

| Member | Contribute and seal | Open the envelope |
|---|---|---|
| `0x4143...cbA7` | [block 12173541](https://mainnet.qie.digital/tx/0xe07819367969e53181051c7e378ab7f02b0bbd2f3fbdf6f16e6397a6fcf7a65d) | [block 12203976](https://mainnet.qie.digital/tx/0x1888f20f19c7f08923dc23853633d59d0edc8571cb48703c594e866a55331532) |
| `0x01C8...7752` | [block 12173604](https://mainnet.qie.digital/tx/0x089072e8e9b932a49b95bbdedc0e8be4b07a16b5776a9067522ae12933caaec1) | [block 12203965](https://mainnet.qie.digital/tx/0xf604ab9ac879eb8090942a721da22a487a88b0fe607dffd547cd35d57802fabf) |
| `0x5A0b...ba32` (winner) | [block 12173634](https://mainnet.qie.digital/tx/0xd3aecb46f42fde40c6851026e82f6642b57c44896c7bb826d422bf73ecae5ef1) | [block 12203954](https://mainnet.qie.digital/tx/0x85c334c2e16ec8918a825e7a8408147748dbb71cafe527d8bcd8b20e3728cba0) |

The result can be recomputed from the transaction data. Each opened secret matches the commitment sealed earlier, and
combining the three secrets with the contract's formula gives candidate index 2, which is `0x5A0b...ba32`, the same
winner as the `Drawn` event. The calculation is in docs/mainnet.md.

| Item | QUSDC | Transaction |
|---|---|---|
| Collected money | 3 | [draw](https://mainnet.qie.digital/tx/0x6c95a2cfdab39bc116e459b513beefb2d84c83483c1b8f5078f3cc7ce059603f), block 12219934 |
| Draw fee, to the keeper | 0.03 | same |
| Held for later contributions | 1 | same |
| Withdrawn by the winner | 1.97 | [claim](https://mainnet.qie.digital/tx/0x6de09469008895ddf30d3c21cc18429640a7988bedd74d6e81540a2631d49f82), block 12220138 |

### Drawing together: mainnet group 1, round 2

The round 1 winner contributed but was no longer a candidate. Both remaining candidates contributed with a sealed
envelope and opened it, so `fallbackSeed = false` again.

| Member | Contribute and seal | Open the envelope |
|---|---|---|
| `0x4143...cbA7` (winner) | [block 12220287](https://mainnet.qie.digital/tx/0x21ef0f4128c072281ddd4aeaaa5405234f9b072af9088b7fadbb35cfc842262e) | [block 12246766](https://mainnet.qie.digital/tx/0x8fd0c315ef988200f47000192b9975e3bf7a25fbef464e26f1ac1e1e3844a958) |
| `0x01C8...7752` | [block 12220268](https://mainnet.qie.digital/tx/0xb80370546f1e20fcef6ba92d25fd472c367068d5c127f9e810cfab93f56d4e2f) | [block 12246787](https://mainnet.qie.digital/tx/0xd1e42f5513b03a7ae8023b55c9f2d10c278e64aaf5c7b38f085f1c51a2b0ba4a) |

Recomputing from the two opened secrets gives candidate index 0, `0x4143...cbA7`, the same winner as the `Drawn` event
in the [draw transaction](https://mainnet.qie.digital/tx/0x8baaa9ca1439c714214f35f0a84c42716e29e5c16ed2b547739b239e477a4283), block 12259177. Collected money 3 QUSDC: payout 2.97, draw fee 0.03, held funds 0
because the winner's collateral of 1 QUSDC already covers their one remaining contribution. The winner withdrew the
2.97 with [claim](https://mainnet.qie.digital/tx/0xeb6875a955e0f296f14ad2259af3573408ab125ec20ad2d1a0e8f1fdf8468fda),
block 12269639. The draw was late; see [Current status](#current-status).

### Mainnet group 1, round 3 and final settlement

Only one candidate was left, `0x01C8...7752`. It contributed with a sealed envelope
([block 12259881](https://mainnet.qie.digital/tx/0xae76df5b8bde9987ca7fa7d6dd328f58a7c3fda82e7e1006d1fcda062330b732))
but did not open it, so the draw used the fallback method (`fallbackSeed = true`). With one candidate there is only one
possible result, so this round is not evidence for drawing together. At 100% coverage an unopened envelope is not
fined. The same transaction settled debts (none) and finished the group.

| Item | QUSDC | Transaction |
|---|---|---|
| Collected money | 3 | [draw](https://mainnet.qie.digital/tx/0x7427ba60bfa40309e29f80538f315d540bb1a6dee5edaaf840b282d831ae4c18), block 12314574 |
| Draw fee, to the keeper | 0.03 | same |
| Payout to `0x01C8...7752`, held funds 0 | 2.97 | same |
| Withdrawn by `0x01C8...7752`: payout 2.97 and collateral 1 | 3.97 | [withdraw](https://mainnet.qie.digital/tx/0x4dd055e28997f417a8e0e3a7179bd3938118143791995a75c4f675b02273bcc5), block 12314726 |
| Withdrawn by `0x4143...cbA7`: collateral | 1 | [withdraw](https://mainnet.qie.digital/tx/0xf52b303e89dc547c376a82a8b952bd02f4cdb9af69766c2e1eb3d3452159c033), block 12314747 |
| Withdrawn by `0x5A0b...ba32`: held funds 1 and collateral 1 | 2 | [withdraw](https://mainnet.qie.digital/tx/0xd34800cc75fb76e569dffb9aadbfa4d20a54fb59c98784d58e2aec5411ca45d5), block 12314762 |

Whole group: 12 QUSDC paid in (collateral 3, contributions 9) and 12 paid out (claims 1.97 and 2.97, withdrawals
6.97, draw fees 0.09). Each member paid in 4 and got back 3.97, so each lost exactly the 0.03 draw fee of their own
turn. The contract's QUSDC balance is 0.

### Missed contributions and final settlement: testnet group 4

Three members, a contribution of 100 MockQUSDC, finished. All three contributed only in round 1, and nobody opened an
envelope in any round. Rounds 1 and 2 used the fallback method, and round 3 went to the member in the queue. This group
shows how missed contributions are settled. It is not evidence for drawing together.

| Item | MockQUSDC | Transaction |
|---|---|---|
| Paid in (collateral 300, contributions 300) | 600 | listed in docs/mainnet.md |
| Draw fees, 3 + 3 + 2 | 8 | [1](https://testnet.qie.digital/tx/0x0ce4832ffb04bfb0d82dbc1c7c7fb856c5c926adaee3ccdc1a204a9488bf6a5d), [2](https://testnet.qie.digital/tx/0xb7d40379e2661173497836b5921e8964df6f864c6d04b4f0f694b8fb1ec887f3), [3](https://testnet.qie.digital/tx/0x07ae469cbc093b8767fc61547b6f360ba81b6bdcc3b58cfea5915f67e1654688) |
| Withdrawn by the members, 207 + 207 + 178 | 592 | [1](https://testnet.qie.digital/tx/0x907bdbfd1eeaebe4824269c8632d5b1a2e0de17d80360dcdc4c964764f02b0c5), [2](https://testnet.qie.digital/tx/0xf0334fec5862a41054734b8b130aacf7b4e77708929af89bb70ac331a07f6f7c), [3](https://testnet.qie.digital/tx/0xf6995b0489eb19532a330f02551b47b2f58d5d8bf9c7ab56d490e4be619cc8c1) |
| Contract balance, 29 November 2026 | 0 | |

## Current status

Read from the chain on 9 December 2026 (QIE Mainnet block 12472278).

- **Hackathon result:** Kocok did not win a prize in QIE Mainnet Hackathon 3.0 (results announced 8 December 2026).
- **Mainnet group 1 finished one full cycle.** Round 3 was drawn on 2 December 2026 and all three members withdrew
  everything the same evening (see [Evidence](#mainnet-group-1-round-3-and-final-settlement)). The Kocok contract
  holds 0 QUSDC.
- **Every member wallet belongs to the developer**, and the deployer wallet sent them QIE for gas (blocks 12149409 to
  12149419). This was a test, not a pilot with real users.
- **Two draws were late.** Round 2 was mined 3 hours 28 minutes after the open phase ended (29 November, 17:29:21 WIB,
  UTC+7), because the laptop running the keeper was off. Round 3 was mined 34 hours 14 minutes late for the same
  reason: the open phase ended 1 December, 08:57:41 WIB, the laptop was off, and the keeper drew only when it was on
  again, on 2 December, 19:11:36 WIB. Anyone could have called `draw` in between, but nobody did. No money was lost,
  but this is a real example of the limit of a keeper that is not up 24 hours a day: the keeper and Telegram service
  still run on the developer's laptop, not on a server.
- The contract has had no independent audit. Reviews were done by the developer with AI assistance.

Judges' feedback and what has been done about it:

| Feedback | Status |
|---|---|
| "The second contract is not source-verified. Verify it." | Done on 9 December 2026. The only other contract the deployer created on mainnet is `UjiBlockhash` ([`0x0624...7E6B`](https://mainnet.qie.digital/address/0x062435F387d5F238d243fc9d990FdeeF4e987E6B)), a test contract that measured `blockhash`, now verified from [script/UjiBlockhash.sol](script/UjiBlockhash.sol). The two unverified testnet contracts (MockQUSDC and UjiBlockhash) were verified too. |
| "Activity came from wallets funded by the deployer. Run a real group through a full cycle." | Not done yet. Group 1 completed a full cycle, but with developer wallets only. |
| "Explain the source of randomness for the draw." | Done: [Where the randomness comes from](#where-the-randomness-comes-from). |

## Known risks

These are the same cards as on the landing page.

**Fallback draw.** If nobody opens an envelope, the draw uses a fallback method whose result can be known or arranged before the draw. One opened envelope is enough to avoid the fallback method.

**The last envelope opener.** The member who opens their envelope last can choose which other person wins, but can't make themselves win or take money. Everyone can see who held back their envelope.

**Two wallets, one person.** The contract can't tell if two wallets belong to the same person. Someone with two wallets in one group can steer the draw toward one of them, so invite people you know.

**The QUSDC token.** Contributions use the QUSDC token. We checked the QUSDC contract directly on chain: it is managed by one ordinary wallet, and that wallet can allow tokens to be burned from any address, including the balance in the Kocok contract. That is why we start on mainnet with small amounts.

Technical note on the fallback draw: `blockhash` returns 0 inside real transactions on QIE testnet and mainnet, so the
fallback result depends only on the group number, the round, and the list of candidates. It can be computed in
advance. Measurements are in [docs/bukti-blockhash.md](docs/bukti-blockhash.md), and the QUSDC checks are in
[docs/cek-qusdc-mainnet.md](docs/cek-qusdc-mainnet.md). The other accepted risks are in [SPEC.md](SPEC.md).

## Run it locally

You need [Foundry](https://getfoundry.sh) and Node.js 22.18 or newer. `scripts/dev-env.sh` loads Node 22 from nvm and
adds Foundry to `PATH`. Run everything from the repository root.

```bash
git clone --recurse-submodules https://github.com/tronic21-ctrl/kocok.git
cd kocok
source scripts/dev-env.sh
```

Contracts:

```bash
forge build
FOUNDRY_INVARIANT_RUNS=32 forge test    # lighter invariant runs; plain "forge test" is slower
```

Frontend (testnet by default; needs Foundry's `anvil` for the tests):

```bash
(cd frontend && npm ci && npm test)
(cd frontend && npm run dev)                          # http://127.0.0.1:5173
(cd frontend && VITE_JARINGAN=mainnet npm run dev)    # QIE Mainnet, real QUSDC
```

Agent:

```bash
(cd agent && npm ci && npm test && npm run typecheck)
AGENT=1 bash script/demo-anvil.sh       # one full cycle on a local chain, drawn by the keeper
```

Running the keeper and Telegram service against a real network needs a Foundry keystore and a bot token. See
[docs/jalankan-server.md](docs/jalankan-server.md). Never put a private key in the repository or in an `.env` file.

## Folder structure

| Folder | Contents |
|---|---|
| `src/` | The Kocok contract |
| `test/` | Foundry unit, fuzz, and invariant tests; security tests in `test/security/` |
| `script/` | Deploy scripts, local demos, penalty simulation |
| `scripts/` | Shell environment and service scripts |
| `frontend/` | React app and landing page |
| `agent/` | Keeper, indexer, read-only API, Telegram reminders |
| `deploy/` | systemd units for the keeper and the service |
| `docs/` | Reports, mainnet runbook, evidence, design notes (mostly Indonesian) |
| `lib/` | Git submodules: forge-std and OpenZeppelin Contracts |

## How it was built

Kocok was designed by Riko, a solo developer. Riko made the product decisions, reviewed the work, and ran the mainnet
deployment and tests. The implementation was assisted by Claude Code, an AI coding tool, under Riko's review. The
working rules given to the AI are in [CLAUDE.md](CLAUDE.md), and the review roles are in
[.claude/agents](.claude/agents).

## License

TBD
