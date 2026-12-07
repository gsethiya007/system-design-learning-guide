# System Design 2.0 — Complete Learning Guide

Nov 2, 2026 · @gaurav sethiya

This guide rebuilds all 60 lectures of Jordan's *Systems Design 2.0* playlist ([playlist](https://www.youtube.com/playlist?list=PLjTveVh7FakLdTmm42TMxbN8PvVn5g4KJ)) as one study document, in the exact order he teaches them.

## How to use this guide

Every lecture section has the same five parts:

- **Section title and video link.** Watch alongside, or use the section as the replacement for a rewatch.
- **Core concepts & architectural goals.** What problem the lecture solves and which properties (latency, throughput, durability, consistency, availability) it is optimising.
- **Detailed technical breakdown.** Numbered steps in Jordan's order: the naive approach, why it breaks, the mechanism that fixes it, and the example he uses.
- **Trade-offs, bottlenecks & solutions.** A table of every limitation raised in the lecture and what it costs to fix it.
- **Beyond the lecture.** Interview-relevant additions and modern context that sit on top of the lecture without replacing it. Everything in this part is marked as an addition.

Source note: the lecture content comes from notes generated per video by Gemini Notebook from each video's transcript, not from a verbatim transcript. Lecture 27 (Consistent Hashing) could not be imported because YouTube has no transcript for it, so that section is reconstructed from the standard material and from Lecture 57, and is labelled that way. Some of Jordan's crude joke examples are kept only where they carry the concept, in neutral wording.

## The course at a glance

The playlist builds bottom-up: single-node storage first, then many nodes, then whole systems.

```mermaid
flowchart LR
  A["1. Single-node storage<br/>L1-L6 indexes<br/>L14-L15 storage formats"] --> B["2. Transactions<br/>L7-L13 ACID, isolation,<br/>2PL, SSI"]
  B --> C["3. Replication<br/>L16-L24 leaders, conflicts,<br/>CRDTs, quorums"]
  C --> D["4. Partitioning & consensus<br/>L25-L31 sharding, 2PC,<br/>linearizability, Raft, ZooKeeper"]
  D --> E["5. Choosing databases<br/>L32-L38 SQL/NoSQL, MySQL/Postgres,<br/>VoltDB, Spanner, Mongo/Cassandra, HDFS, HBase"]
  E --> F["6. Batch & stream processing<br/>L39-L45 MapReduce, joins, Spark,<br/>brokers, Kafka, Flink"]
  F --> G["7. Specialised stores<br/>L46-L50 search, time series,<br/>graph, geospatial"]
  G --> H["8. Caching & delivery<br/>L51-L56 caches, eviction, Redis,<br/>CDN, object stores"]
  H --> I["9. Networking & deployment<br/>L57-L60 load balancing, TCP/UDP,<br/>WebSockets/SSE, microservices"]
```

Three ideas recur through the whole course, so learn to spot them:

- **Every index or cache trades write cost for read speed.** This first appears in L2 (Database Indexes) and returns in L5 (LSM Tree + SSTable), L14 (Column-Oriented Storage), L46 (Search Indexes) and L52 (Distributed Cache Writes).
- **Every replication scheme trades consistency for latency and availability.** It runs from L16 (Intro to Replication) through L24 (Replication Summarized) and comes back in L28 (Linearizable Databases), L35 (Google Spanner) and L36 (MongoDB vs. Cassandra).
- **Coordination (locks, 2PC, consensus) is correct but slow, so good designs avoid needing it.** See L12 (Two-Phase Locking), L26 (Two-Phase Commit), L29 to L31 (Raft Leader Election, Raft Writes, ZooKeeper), L40 (Batch Job Joins) and L44 (Stream Processing Joins).

## 1. What is Systems Design?

[Watch L1](https://www.youtube.com/watch?v=bwt09KXDH94) · 8:41

Systems design starts when one machine can no longer serve the traffic or hold the data, and its first move is to separate compute from storage.

### Core concepts & architectural goals

- **Scale beyond one box.** Traffic and data volume outgrow a single server, so the work has to be spread over many machines.
- **Durability.** Data must survive power loss, reboots and hardware failure.
- **Shared source of truth.** Every application server must see the same user state.
- **Fault tolerance.** No single machine's failure should take the system down or lose data.
- **Independent scaling.** The compute tier and the storage tier should grow separately.

### Detailed technical breakdown

**Step 1: Client, server, and the volatility of RAM**

1. A client (a phone or browser) sends a request to an application server in a data center. Jordan's example is himself asking Facebook for his profile picture and post history.
2. The naive server keeps that data in **RAM**. RAM is fast, but it is volatile: unplug the server or lose power and every byte is gone.
3. The fix is to persist data on a **hard disk drive (HDD)**, a spinning platter with a moving read/write arm. It is slower than RAM but non-volatile, so data survives reboots.

**Step 2: Decouple the application tier from storage**

1. One server cannot absorb all client traffic, so you add servers A, B and C behind the front door.
2. If profile data sits on server A's local disk, a request routed to server B or C cannot find it. Jordan jokes about users as "betas" and "the alpha" hitting different servers.
3. The fix is a dedicated **database** server (drawn as a cylinder). Application servers become **stateless**: they hold no user data of their own and query the database for every read and write.

**Step 3: One database becomes the new bottleneck**

1. App servers now scale horizontally, but every request lands on one database.
2. **Vertical scaling** (a bigger CPU, more RAM, more disk) runs into physical hardware limits.
3. That single database is also a **single point of failure**. Jordan's example: spill coffee on it and you get instant downtime and permanent data loss unless replicas or backups exist.
4. The fix, which is the rest of the course, is **distributed storage**: replication, partitioning (sharding) and caching across many nodes.

```mermaid
flowchart LR
  C1[Client] --> LB[Load balancer]
  C2[Client] --> LB
  LB --> A1[App server A<br/>stateless]
  LB --> A2[App server B<br/>stateless]
  LB --> A3[App server C<br/>stateless]
  A1 --> DB[(Database<br/>source of truth)]
  A2 --> DB
  A3 --> DB
  DB -. next lectures .-> R[(Replicas / shards / caches)]
```

The stateless app tier scales out freely. The single database is what the remaining 59 lectures take apart.

### Trade-offs, bottlenecks & solutions

| Bottleneck | Why it hurts | Solution in lecture | Cost of the solution |
| --- | --- | --- | --- |
| Data in RAM | Lost on power failure | Persist to HDD | Disk is far slower than RAM |
| Data on one app server's disk | Other app servers can't see it | Dedicated database tier, stateless app servers | Extra network hop per request |
| One database server | Hardware ceiling and single point of failure | Replication, partitioning, caching | Consistency and coordination complexity |

### Beyond the lecture

- *Addition:* In interviews, open every design with this exact progression: requirements, then API, then a single box, then splitting stateless compute from stateful storage, then scaling the storage. It shows you know where the hard part is.
- *Addition:* Latency numbers worth memorising: an L1 cache reference is \~1 ns, a main-memory reference \~100 ns, an SSD random read \~100 µs, an HDD seek \~10 ms, and a cross-continent round trip \~150 ms. These justify every "keep it in RAM" and "avoid the network" decision later in the course.
- *Addition:* Most production systems use SSDs, not spinning disks. The sequential-versus-random gap shrinks but does not vanish, so the disk-locality arguments in L2 to L5 still hold.

**Key terms:** client · RAM (volatile) · HDD (persistent) · application server · stateless · database (source of truth) · vertical vs. horizontal scaling · single point of failure · fault tolerance

## 2. Database Indexes: What do they do?

[Watch L2](https://www.youtube.com/watch?v=LzNdvuj3a5M) · 10:45

An index makes reads fast by keeping extra structure, and every write pays to maintain it. That trade is the whole lecture.

### Core concepts & architectural goals

- **Fast point lookups.** Find the row where `key = X` without scanning the table.
- **Fast range queries.** Find all rows with keys between A and B, for example posts from the last hour.
- **Respect disk physics.** Sequential disk access is far cheaper than random seeks, so data that is read together should sit together (locality).
- **Accept a write penalty only where reads dominate.** Most web apps (feeds, profiles) are read-heavy.

### Detailed technical breakdown

**Step 1: Disk locality and the unindexed table**

1. Data lives on an HDD. A mechanical arm moves across a spinning platter, and arm movement (a seek) is the slow part.
2. **Locality:** bytes that sit next to each other on disk are read far faster than bytes scattered across it.
3. The naive layout is rows written one after another into a table file with no index.
4. A point query such as `name = "Jordan"` must check every row from top to bottom. That is a **linear scan, O(N)**.
5. An in-place update has the same cost: you first have to find the row.
6. Jordan's example table holds names and shoe sizes: Jordan 18, Donald 7, Shaq 24. Changing Shaq from 24 to 26 forces a full top-to-bottom scan.

**Step 2: Append-only writes make writes O(1)**

1. To stop paying O(N) per write, treat the file as an **append-only log**. Every insert or update is written at the end of the file, and the database keeps a pointer to the end.
2. Writes become **O(1)** and purely sequential, which is ideal for disks.
3. To read, scan **backwards** from the end, because the first match you hit is the newest version.
4. Example: Donald's size changes to 6, so a new row "Donald 6" is appended. The old "Donald 7" row stays in the file.
5. **Still broken:** reads are still O(N), and they get worse over time. Stale versions pile up and the file grows without bound. For read-heavy apps this is unacceptable.

**Step 3: Indexes for point lookups and range queries**

1. A read-heavy product like Facebook needs two query patterns to be fast:
   - **Point lookup:** fetch the record for exactly one key.
   - **Range query:** fetch every record in a key range (names A to B, posts in the last hour).
2. **Database index:** a separate structure built on a column that keeps keys **sorted** (or hashed), so lookups become binary search (O(log N)) or hash lookups (O(1)).
3. **New trade-off:** every write must update the table *and* the index. Writes slow down and storage grows.
4. Example: loading a newsfeed, or all of a user's posts between two timestamps, without scanning every post in the database.

```mermaid
flowchart TB
  subgraph S1["Step 1: plain table"]
    direction LR
    a1["write O(N)<br/>find row first"] --- a2["read O(N)<br/>full scan"]
  end
  subgraph S2["Step 2: append-only log"]
    direction LR
    b1["write O(1)<br/>append at end"] --- b2["read O(N) and growing<br/>scan backwards"]
  end
  subgraph S3["Step 3: table + index"]
    direction LR
    c1["write = table + index update<br/>slower, more space"] --- c2["read O(log N) or O(1)<br/>points and ranges"]
  end
  S1 --> S2 --> S3
```

Each step fixes one side of the read/write balance. The index is the one that fixes reads while charging writes.

### Trade-offs, bottlenecks & solutions

| Approach | Write cost | Read cost | Main problem |
| --- | --- | --- | --- |
| Unindexed table, in-place updates | O(N) (find the row first) | O(N) scan | Everything is slow at scale |
| Append-only log | O(1) sequential | O(N), worsens as stale versions accumulate | Unbounded growth, slow reads |
| Indexed table | O(log N) extra per index | O(log N) or O(1) | Each extra index slows every write and uses space |

### Beyond the lecture

- *Addition:* Real databases combine Step 2 and Step 3. The append-only write-ahead log gives durability, and indexes give read speed. You'll see this again in L3 to L5.
- *Addition:* Index only the columns your queries actually filter, join or sort on. Each unused index is pure write overhead. In interviews, name the exact query each index serves.
- *Addition:* Watch out for **low-cardinality columns** (such as a boolean). An index on them rarely helps, because the database will scan anyway.

**Key terms:** disk locality · seek · linear scan O(N) · append-only log · point lookup · range query · database index · read vs. write trade-off

## 3. How do Hash Indexes work?

[Watch L3](https://www.youtube.com/watch?v=I1wQsY-Nh_k) · 13:35

A hash index gives O(1) reads and writes, but only if every key fits in RAM and you never need a range query.

### Core concepts & architectural goals

- **Constant-time point access** for key-value lookups.
- **Avoid random disk seeks:** hashing scatters keys on purpose, so the structure must live where random access is cheap, which is RAM.
- **Durability despite RAM:** recover the index after a crash.
- **Know the limits:** capacity is bounded by memory, and ranges are unsupported.

### Detailed technical breakdown

**Step 1: From linear scans to an in-memory hash map**

1. An unindexed search (`name = "Jordan"`, `id = 10`) is an O(N) scan.
2. A **hash function** is a deterministic black box that maps a key (for example a string) to an integer slot in an array.
3. Reads and writes jump straight to the computed slot: **O(1)**.
4. Example: `hash("Jordan") = 4` and `hash("Apple") = 6` in a 10-slot array.
5. **Collisions** happen when two keys land in the same slot, such as "Shaq" also hashing to 4. Two fixes:
   - **Chaining:** each slot holds a linked list of entries.
   - **Open addressing / probing:** move to the next free slot.

**Step 2: Why the hash map has to live in RAM**

1. A good hash function spreads keys evenly, which is the opposite of locality.
2. On a spinning disk, each lookup becomes a **random seek** of the mechanical arm, which is extremely slow.
3. So keep the whole hash map in **RAM**. It maps each key to the **byte offset** of the row on disk.
4. Example: "Jordan", "Shaq" and "Donald" sit in RAM, each pointing to its row's disk address. One lookup is followed by one disk read.
5. **Still broken:**
   - **RAM is volatile.** A crash wipes the index.
   - **RAM is expensive and small** compared with disk, so *all keys must fit in memory*.

**Step 3: Durability with a write-ahead log (WAL)**

1. Append every write **sequentially** to a WAL file on disk. This is fast because there is no seeking.
2. On restart, **replay the WAL top to bottom** to rebuild the in-memory hash map.
3. Example log line: "change size of row Jordan to 10." Replaying it after a reboot recreates the RAM state.

**Step 4: The range-query wall**

1. Hashing deliberately scrambles key order.
2. A query for all names between "A" and "B" (Alex, Abe, Allen) has only two options:
   - Try every possible string between "A" and "B", which is infinite.
   - Scan every slot, which is back to O(N).
3. Conclusion: hash indexes are excellent for **point lookups** and useless for **ranges**.

```mermaid
flowchart LR
  W[Write: key=Jordan, size=10] --> WAL[(WAL on disk<br/>sequential append)]
  W --> HM[In-memory hash map<br/>hash key to slot]
  HM -->|slot 4: byte offset| DATA[(Data file on disk)]
  R[Read: key=Jordan] --> HM
  CRASH[Crash / reboot] -.replay top to bottom.-> WAL
  WAL -.rebuilds.-> HM
```

Reads go RAM to one disk read. Durability comes from the WAL, not from the hash map.

### Trade-offs, bottlenecks & solutions

| Bottleneck | Why it happens | Solution | Cost |
| --- | --- | --- | --- |
| O(N) scans | No index | In-memory hash map | Memory usage |
| Collisions | Two keys, one slot | Chaining or probing | Slightly slower worst case |
| Random disk seeks | Hashing destroys locality | Keep the index in RAM | Capacity capped by RAM |
| Index lost on crash | RAM is volatile | Sequential WAL plus replay | Recovery time grows with the log |
| Range queries | Key order is scrambled | None in a hash index (use a B-tree or LSM) | Must pick a different structure |

### Beyond the lecture

- *Addition:* This is essentially **Bitcask** (Riak's storage engine): an in-RAM hash of keys to file offsets over append-only data files.
- *Addition:* Real systems also **snapshot** the in-memory map periodically, so recovery replays only the WAL tail rather than the whole history.
- *Addition:* In interviews, choose a hash index for exact-match key-value access, such as session stores and caches. Mention up front that ranges need another structure.

**Key terms:** hash function · collision (chaining, probing) · in-memory hash index · byte offset · write-ahead log · point lookup · range-query limitation

## 4. How do B-Tree Indexes work?

[Watch L4](https://www.youtube.com/watch?v=Z2OaqmxiH20) · 9:12

A B-tree is a sorted, self-balancing tree stored on disk. It handles datasets far larger than RAM and supports range queries, but writes are slower and more complex.

### Core concepts & architectural goals

- **Fix both hash-index limits:** support **range queries** and datasets **larger than RAM**.
- **Minimise disk seeks:** a wide, shallow tree means few page reads per lookup.
- **O(log N)** reads, updates and inserts.
- **Crash safety** for multi-page structural changes.

### Detailed technical breakdown

**Step 1: Disk-resident, page-based tree**

1. Keys and child pointers live in fixed-size disk blocks called **pages**.
2. Each page holds a **sorted list of keys** with references to child pages that cover each key range.
3. A lookup starts at the root and follows the boundary that brackets the target key down to a leaf.
4. **Large fan-out** (many children per page) keeps the tree **shallow**, so only a few disk reads are needed.
5. Example: student math scores indexed alphabetically. The root sends "A to E" to one child and "E to O" to another. A leaf page holds records such as "Edward: 80" and "Gordon: 95".
6. Because the leaves are sorted, a **range query** is one descent followed by sequential reads across adjacent leaves.

**Step 2: Full pages and node splitting**

1. Reads and in-place updates follow pointers down in **O(log N)**.
2. An insert ("Betty: 90") into a leaf that is already full would overflow the page.
3. **Node split:**
   - Divide the full leaf into two half-full pages.
   - Promote a boundary key into the parent page.
   - If the parent is also full, the split **cascades upward**.
   - If the root splits, create a **new root** above the two halves. Tree height grows by one, and every leaf stays at the same depth (self-balancing).
4. Example: a leaf holds "Adam, Bob". If there is room, Betty slots in as "Adam, Betty, Bob". If not, the page splits into "Adam, Betty" and "Bob", and the parent's range boundaries are updated.

**Step 3: Crash safety with a WAL**

1. A cascading split means **several separate writes to different disk locations**.
2. If power fails midway, for example after the new leaves are written but before the parent pointer is updated, the tree is **corrupted**.
3. Fix: write the **planned structural changes to a WAL first**, then modify the pages. On reboot, replay the WAL to restore a consistent tree.

```mermaid
flowchart TB
  ROOT["Root page<br/>[ E | O ]"] --> L1["Page: keys < E<br/>Adam, Betty | Bob"]
  ROOT --> L2["Page: E to O<br/>Edward 80, Gordon 95"]
  ROOT --> L3["Page: keys >= O<br/>..."]
  L1 -.sibling scan for ranges.-> L2
  L2 -.-> L3
```

A lookup reads one page per level. A range query descends once, then walks the sorted leaves.

### Trade-offs, bottlenecks & solutions

| Issue | Detail | Solution | Cost |
| --- | --- | --- | --- |
| Need ranges and more data than RAM | Hash index can't do either | Disk-resident sorted B-tree | Reads touch disk (mitigated by caching upper levels) |
| Insert into a full page | Page overflow | Node split, cascading upward, new root if needed | Several disk writes per insert |
| Crash mid-split | Pointers left inconsistent | WAL before page modification | Every write is written twice (WAL plus page) |
| Write throughput | Random in-place page updates | Accept it, or use an LSM tree (L5) | Slower writes than hash or LSM |

### Beyond the lecture

- *Addition:* Real B-tree pages are small, typically **4 to 16 KB** (PostgreSQL uses 8 KB, InnoDB 16 KB), sized to match the disk/OS block. Upper levels usually stay cached in RAM, so a lookup often costs one disk read.
- *Addition:* Most production databases use **B+ trees**: values live only in the leaves, and leaves are linked for fast range scans.
- *Addition:* B-trees are the default index in nearly every relational database (PostgreSQL, MySQL/InnoDB, SQL Server, Oracle). They are read-optimised, while LSM trees are write-optimised.

**Key terms:** self-balancing tree · disk pages · fan-out · node splitting · cascading split · range-query support · write-ahead log

## 5. LSM Tree + SSTable Database Indexes

[Watch L5](https://www.youtube.com/watch?v=ciGAVER_erw) · 15:35

An LSM tree turns random disk writes into memory writes plus sequential flushes. Writes become very fast, and reads become more complicated.

### Core concepts & architectural goals

- **Maximise write throughput** for write-heavy workloads.
- **Keep sorted order**, so range queries still work, unlike a hash index.
- **Durability** through a WAL.
- **Bound read cost** with sparse indexes, Bloom filters and compaction.

### Detailed technical breakdown

**Step 1: Start with an in-memory balanced tree (the memtable)**

1. B-trees write to disk on every insert, which is slow for heavy ingest.
2. Instead, put every read and write into a **balanced binary search tree in RAM**: a red-black tree, an AVL tree, or an in-memory B-tree. Operations are **O(log N)**, with smaller keys to the left and larger keys to the right.
3. Example: inserting student math scores, such as a new entry for Chuck placed to the right while the tree stays balanced.
4. **Broken:** RAM is volatile, and RAM is much smaller and more expensive than disk.

**Step 2: Add a WAL for durability**

1. Append every write sequentially to a WAL on disk, which is cheap.
2. After a crash, replay the WAL to rebuild the memtable.
3. **Still broken:** the memtable eventually outgrows RAM.

**Step 3: Flush to immutable SSTables; reads and deletes**

1. When the memtable hits a size threshold, write it to disk as a **Sorted String Table (SSTable)**: an immutable file of sorted keys. Producing it is an **O(N) in-order traversal**. Then reset the memtable.
2. **Read path:** check the memtable first, then the SSTables from **newest to oldest**. The first hit wins.
3. **Deletes:** SSTables can't be edited, so write a **tombstone** (a deletion marker) into the newest data.
4. Example: deleting "Jordan" writes a tombstone that overrides his old score of 10 sitting in an older SSTable.
5. **Still broken:** SSTables accumulate. Reads may binary-search many files, a missing key checks every file, and disk fills with stale versions and tombstones.

**Step 4: Read optimisations and compaction**

1. **Sparse index:** keep a few keys per SSTable with their file offsets (e.g. Adam, Jordan, Sam, Quincy) to narrow the binary search to a small block.
2. **Bloom filter** per SSTable: a probabilistic structure that answers "definitely not here" or "maybe here". A definite no skips the file entirely. Example: a lookup for a non-existent key ("Tech Lead") is rejected immediately.
3. **Compaction:** in the background, merge SSTables with an **O(N) two-pointer merge** of sorted lists. Keep only the newest value per key (Alex 91 becomes Alex 93) and drop keys covered by tombstones.

```mermaid
flowchart LR
  W[Write] --> WAL[(WAL<br/>sequential)]
  W --> MT[Memtable<br/>balanced tree in RAM]
  MT -->|size threshold:<br/>in-order flush| S3[(SSTable 3<br/>newest)]
  S3 --- S2[(SSTable 2)]
  S2 --- S1[(SSTable 1<br/>oldest)]
  S1 & S2 -->|background compaction<br/>two-pointer merge| SC[(Compacted SSTable)]
  R[Read] --> MT
  R -->|miss: newest to oldest,<br/>Bloom filter + sparse index first| S3
```

Writes never touch existing files. Reads walk newest to oldest, and Bloom filters plus sparse indexes keep that walk short.

### Trade-offs, bottlenecks & solutions

| Bottleneck | Solution | Remaining cost |
| --- | --- | --- |
| B-tree's random disk writes | Memtable in RAM | Volatile, bounded by RAM |
| Volatility | WAL | Replay time after a crash |
| Memtable outgrows RAM | Flush to immutable SSTables | Reads must check many files |
| Can't edit SSTables | Tombstones | Dead data occupies disk until compaction |
| Lookups for absent keys | Bloom filters | False positives (rare, tunable) |
| Binary search across a big file | Sparse index | Small extra memory |
| File count and dead data grow | Background compaction | CPU and disk I/O spent on rewriting (write amplification) |

**B-tree vs. LSM in one line:** B-trees favour reads with predictable latency, while LSM trees favour writes and accept read amplification and compaction work.

### Beyond the lecture

- *Addition:* LSM engines include **LevelDB, RocksDB, Cassandra, HBase and ScyllaDB**. Lectures 36 and 38 lean on this.
- *Addition:* Compaction strategies: **size-tiered** (fewer rewrites, more read amplification) vs. **leveled** (more rewrites, faster reads). Interviewers like hearing this trade-off named.
- *Addition:* A Bloom filter has no false negatives. Its false-positive rate depends on bits per key, and about 10 bits per key gives roughly 1%.

**Key terms:** memtable · WAL · SSTable · in-order traversal · tombstone · sparse index · Bloom filter · compaction · write/read amplification

## 6. Indexes Concluded

[Watch L6](https://www.youtube.com/watch?v=QO7KTO-8RWM) · 7:02

Abstractly, every index is just sorted keys. The real design choice is where the row data lives relative to those keys.

### Core concepts & architectural goals

- **The universal trade:** each index speeds up reads on a field and adds O(log N) work to every write (in both B-trees and LSM trees).
- **The abstraction:** an index keeps keys sorted so O(N) scans become O(log N) binary searches for both points and ranges.
- **Choose a row-placement strategy:** balance read speed against storage duplication.
- **Multi-column queries:** support filtering on one column while ordering by another.

### Detailed technical breakdown

**Step 1: The core trade-off; an index is "sorted keys"**

1. Whatever the structure, an index maintains sorted order on a key, which turns linear scans into binary searches.
2. Example: a posts table indexed by poster username. Fetching one user's posts no longer scans the whole table.
3. **Clustered index:** the index stores the **full row** next to the key. It is the fastest read on that field.
4. **Broken:** if you build several clustered indexes on different columns, you duplicate the entire row in each, which wastes a lot of disk.

**Step 2: Secondary (address) and covering indexes**

1. **Secondary / address index:** stores only the key plus a **pointer to the row's disk address**. There is no duplication across indexes, but reading non-indexed fields needs **one extra disk fetch**.
2. **Covering index (middle ground):** stores the key plus a **chosen subset of frequently read columns**, so targeted queries are answered from the index alone without duplicating whole rows.
3. **Still broken:** a single-column index sorts by one attribute only. "Posts by this user, ordered by date" forces you to combine indexes and sort manually.

**Step 3: Composite (multi-dimensional) indexes**

1. A **composite index** sorts by a primary field (username), then by a secondary field within each primary value (post date).
2. Example: Jordan's posts appear as Jan 1, Feb 5, Mar 10, grouped under "Jordan". A standalone date index, by contrast, orders every post in the database globally by date.

```mermaid
flowchart LR
  subgraph CL[Clustered index]
    k1[key] --> row1[full row]
  end
  subgraph SE[Secondary index]
    k2[key] --> ptr[disk address] --> heap[(row on disk)]
  end
  subgraph CO[Covering index]
    k3[key] --> sub[key + selected columns]
  end
  subgraph CP[Composite index]
    k4["(username, post_date)"] --> ord["Jordan: Jan 1, Feb 5, Mar 10<br/>Shaq: ..."]
  end
```

The four layouts differ only in what sits next to the sorted key: the whole row, a pointer, some columns, or a second sort key.

### Trade-offs, bottlenecks & solutions

| Index type | Read speed | Storage | Best for |
| --- | --- | --- | --- |
| Clustered | Fastest (row is right there) | Duplicates whole row per index | The single most important access path |
| Secondary (address) | One extra fetch | Minimal | Many indexes on one table |
| Covering | Fast for covered queries | Moderate | Hot queries that read a few columns |
| Composite | Fast for filter + order | Moderate | `WHERE a = ? ORDER BY b` patterns |

### Beyond the lecture

- *Addition:* **Leftmost-prefix rule.** A composite index on `(a, b)` serves queries on `a` alone, or on `a` and `b`, but **not** on `b` alone. The column order is a design decision.
- *Addition:* In InnoDB, the primary key is always the clustered index, and secondary indexes store the primary key rather than a disk address. PostgreSQL stores rows in a heap and points to them from every index.
- *Addition:* Covering indexes enable "index-only scans". In PostgreSQL, add the extra columns with `INCLUDE (...)`.

**Key terms:** abstract index · clustered index · secondary (address) index · covering index · composite index · index-only scan

## 7. Intro to ACID Database Transactions

[Watch L7](https://www.youtube.com/watch?v=oGmxzUBCYtY) · 7:49

ACID is four guarantees for multi-step writes. A, C and D come fairly cheaply from a write-ahead log with commit records. I (isolation) is the expensive one, which is why lectures 8 to 13 exist.

### Core concepts & architectural goals

- **Protect against partial writes** when a crash hits mid-transaction.
- **Preserve invariants**, the rules the data must always satisfy.
- **Prevent race conditions** between thousands of concurrent clients.
- **Never lose committed data.**

### Detailed technical breakdown

**Step 1: Atomicity, all or nothing**

1. Many updates are several writes, and a crash in the middle leaves half-done, invalid data.
2. **Atomicity:** every write in a transaction succeeds, or the whole transaction aborts and leaves no trace.
3. Example: Jordan pays Karina $10. Debit Jordan, then credit Karina.
   - Only the debit lands: $10 vanishes from the system.
   - Only the credit lands: the bank is out $10.
   - Both must succeed or both must fail.

**Step 2: Consistency, keep invariants intact**

1. Even if individual writes are fine, a mid-transaction failure can leave a **rule** broken after reboot.
2. **Consistency:** each transaction moves the database from one valid state to another. Atomic rollback is what enforces this on failure.
3. Example: at least one security guard must always be on shift. Swapping Larry for Oscar means deleting Larry, then inserting Oscar. A crash between the two leaves **zero guards**, which breaks the invariant.

**Step 3: Isolation, handle concurrency**

1. Atomicity and consistency cover crashes, but real databases run **multi-threaded** servers with thousands of concurrent operations.
2. **Isolation:** concurrent transactions behave as if they ran **one after another** (serially).
3. Example of the race: a balance is $0, and Jordan and a friend each add $1 at the same time. Both read 0, both compute 0 + 1 = 1, and both write 1. The final balance is **$1 instead of $2** (a lost update).
4. **Cost:** full isolation is expensive and reduces throughput.

**Step 4: Durability with a WAL and commit record**

1. Committed results held only in memory vanish on power loss.
2. **Durability:** committed data persists on non-volatile storage.
3. Mechanism: append the transaction's writes **sequentially to a WAL**, then append an explicit **commit record**.
   - On reboot, replay transactions that have a commit record.
   - Discard any transaction without one.
4. Example: "Transaction 12: Karina receives $10, Jordan pays $10," then "COMMIT". If power dies before the commit line is written, both writes are thrown away on reboot.

```mermaid
sequenceDiagram
  participant C as Client
  participant DB as Database
  participant WAL as WAL (disk)
  C->>DB: BEGIN, debit Jordan $10, credit Karina $10
  DB->>WAL: append: T12 debit Jordan
  DB->>WAL: append: T12 credit Karina
  DB->>WAL: append: T12 COMMIT
  WAL-->>DB: fsync done
  DB-->>C: committed
  Note over WAL: Crash before COMMIT line: replay discards T12<br/>Crash after: replay re-applies T12
```

The commit record is the single point that decides whether the transaction happened.

### Trade-offs, bottlenecks & solutions

| Property | Failure it prevents | Mechanism | Cost |
| --- | --- | --- | --- |
| Atomicity | Half-applied multi-step writes | WAL plus commit record; rollback | One sequential log write per change |
| Consistency | Broken invariants | Atomic rollback plus constraints | Constraint checks per write |
| Isolation | Race conditions such as lost updates | Isolation levels (L8 to L13) | Locks, aborts or serial execution reduce throughput |
| Durability | Losing committed data | fsync'd WAL before acknowledging | Disk-flush latency on every commit |

### Beyond the lecture

- *Addition:* The "C" in ACID is mostly the application's responsibility. The database provides A, I and D plus declared constraints (foreign keys, `CHECK`, `UNIQUE`). Many textbooks note C is the odd one out.
- *Addition:* **Group commit** batches many transactions' WAL flushes into one fsync. This is how databases keep durability cheap at high write rates.
- *Addition:* Don't confuse ACID consistency with the "C" in CAP (linearizability, L28). They are different properties.

**Key terms:** atomicity · consistency (invariants) · isolation · durability · race condition · lost update · write-ahead log · commit record

## 8. Read Committed Isolation

[Watch L8](https://www.youtube.com/watch?v=oS60pr8H1e0) · 9:31

Read committed guarantees you only ever read or overwrite committed data. Row write locks stop dirty writes, and serving the previous committed value stops dirty reads without blocking readers.

### Core concepts & architectural goals

- **Baseline isolation:** eliminate the two most obvious anomalies, dirty writes and dirty reads.
- **Don't block readers.** Reads vastly outnumber writes, so readers must never wait on writers.
- **Keep it cheap:** no table-wide locks.

### Detailed technical breakdown

**Step 1: Dirty writes and row-level locks**

1. Multi-threaded engines interleave transactions in a **non-deterministic order**.
2. **Dirty write:** one transaction overwrites another's **uncommitted** data.
3. Example: Jordan and Trump both buy the same item at the same moment.
   - Jordan sets `purchaser = Jordan` and `delivery_address = <Jordan's place>`.
   - Trump sets `purchaser = Trump` and `delivery_address = White House`.
   - The interleaving lands Trump's purchaser write and Jordan's address write, so the committed row is **purchaser = Trump, address = Jordan's place**. That is a corrupted hybrid.
4. **Fix: row-level write locks.** A transaction must hold a row's **exclusive lock** to modify it, until it commits or aborts. Other writers on that row wait.
5. **Deadlocks** (A waits on B, B waits on A) are handled by consistent lock ordering, or by a background detector that aborts one transaction.

**Step 2: Dirty reads and prior-value caching**

1. Write locks stop dirty writes, but a reader can still see **uncommitted** changes that later roll back. That is a **dirty read**.
2. Example: Jordan pays Karina $10. The $10 debit from Jordan is visible to a reader before Karina's credit finishes. Karina's credit fails (her account was deactivated), so Jordan's transaction rolls back. The reader has already acted on data that never really existed.
3. **Naive fix: read locks.** Readers take a lock, so they block behind writers. Reads are far more frequent than writes, so this wrecks response times.
4. **Real fix: keep the previous committed value.** While a write is in progress, the database stores both the **old committed value** and the **new uncommitted value**. Readers see the old one until the writer commits and the row pointer flips. Reads **never block**.

```mermaid
sequenceDiagram
  participant T1 as Writer T1
  participant Row as Row (balance)
  participant T2 as Reader T2
  T1->>Row: lock row, write balance=90 (uncommitted)
  Note over Row: committed=100, pending=90
  T2->>Row: read balance
  Row-->>T2: 100 (last committed, no wait)
  T1->>Row: COMMIT, pointer flips to 90, unlock
  T2->>Row: read balance
  Row-->>T2: 90
```

Readers always get the last committed value, and the writer's lock only blocks other writers.

### Trade-offs, bottlenecks & solutions

| Anomaly | Example | Fix | Cost |
| --- | --- | --- | --- |
| Dirty write | Purchaser and address from two buyers mixed | Row-level exclusive write locks | Writers wait; deadlocks must be handled |
| Dirty read | Seeing a debit that later rolls back | Serve the previous committed value | Store two versions of in-flight rows |
| Read locks (rejected) | Readers block behind writers | Not used | Would destroy read latency |
| Still allowed | Read skew, write skew, phantoms | Higher isolation levels (L9 to L13) | More overhead |

### Beyond the lecture

- *Addition:* Read committed is the **default** in PostgreSQL, Oracle and SQL Server. MySQL/InnoDB defaults to repeatable read (its form of snapshot isolation).
- *Addition:* Under read committed, two reads of the same row inside one transaction can return different values (a non-repeatable read). L9 fixes exactly that.
- *Addition:* For counters and balances, use atomic SQL (`UPDATE ... SET balance = balance + 1`) or `SELECT ... FOR UPDATE` to avoid the lost update from L7. Read committed alone does not prevent it.

**Key terms:** commit · dirty write · dirty read · row-level locking · deadlock · prior-value caching · read committed

## 9. Snapshot Isolation

[Watch L9](https://www.youtube.com/watch?v=Tgpa9TrxsfU) · 7:08

Snapshot isolation gives every long read a frozen, point-in-time view by keeping old row versions tagged with transaction numbers. It removes read skew without locking anything.

### Core concepts & architectural goals

- **Consistent multi-row reads** for long-running and analytical queries.
- **No locking of tables** for readers, and readers never block writers.
- **A global order of transactions** derived from the WAL.
- **Accept a storage cost** for keeping old versions.

### Detailed technical breakdown

**Step 1: Read skew during long queries**

1. A query that reads many rows over time can see some rows **before** a concurrent transaction and others **after** it. The result is a state that never existed and appears to break invariants. This is **read skew**, also called the non-repeatable read anomaly.
2. Example: an audit of the Kardashian family's bank accounts, which must always total **$1,000,000**.
   - The auditor reads Caitlyn ($100k), then Kylie, Kendall, Khloe and Kourtney.
   - Before the auditor reaches Chris, Chris transfers $100k to Caitlyn. Caitlyn becomes $200k and Chris becomes $0.
   - The auditor reads Chris = $0. The audit total is **$900k**, an apparent $100k deficit caused purely by timing.

**Step 2: Sequence numbers plus multi-version rows**

1. **Naive fix rejected:** lock the whole table for the audit. That stalls every writer and wrecks throughput.
2. **Snapshot isolation:**
   - Every transaction gets a **monotonically increasing sequence number** from the WAL.
   - An update **does not overwrite**. It adds a new version of the row tagged with its transaction number (multi-version concurrency control).
   - A read at snapshot T **ignores every version written after T** and takes, for each row, the newest version at or before T.
3. Example: Caitlyn's row has several versions at different sequence numbers. The audit picks the version that existed when the audit began. A row created after the snapshot (in Jordan's telling, Chris's account) doesn't appear at all. The audit adds up to a consistent **$1,000,000** with no locks.

```mermaid
flowchart LR
  subgraph Row["Caitlyn's row: versions over time"]
    v1["T1: $100k"] --> v2["T5: $200k"]
  end
  A["Audit snapshot taken at T3"] -->|reads newest version ≤ T3| v1
  W["Transfer committed at T5"] -->|appends new version| v2
```

The audit and the transfer never block each other. Each sees its own consistent version.

### Trade-offs, bottlenecks & solutions

| Problem | Fix | Cost / limit |
| --- | --- | --- |
| Read skew in long queries | Read from a snapshot at a fixed sequence number | Extra storage for old versions |
| Table locks would block writers | Multi-version rows (MVCC) | Garbage collection of dead versions (e.g. VACUUM) |
| Ordering transactions | Monotonic sequence numbers from the WAL | A single ordering source per node |
| Still not covered | Write skew and phantoms (L10) | Needs SSI or 2PL (L12, L13) |

### Beyond the lecture

- *Addition:* This is **MVCC**, used by PostgreSQL, MySQL InnoDB, Oracle and most modern databases. Snapshot isolation is labelled "repeatable read" in PostgreSQL and MySQL.
- *Addition:* Old versions must be cleaned up once no snapshot needs them. In PostgreSQL that's VACUUM. Very long transactions block cleanup and cause table bloat, which is a real production pitfall.
- *Addition:* Snapshot isolation is ideal for backups and analytics, because they read a consistent picture of a live database.

**Key terms:** read skew · non-repeatable read · monotonic sequence numbers · multi-version storage (MVCC) · consistent snapshot · non-blocking reads

## 10. Write Skew and Phantom Writes

[Watch L10](https://www.youtube.com/watch?v=eym48yrObhY) · 6:38

Write skew and phantoms break invariants even when every transaction locks the rows it writes. The fix is to lock what the *check* read, or to create a row you can lock.

### Core concepts & architectural goals

- **Recognise the anomaly:** transactions read **shared state**, then write **different rows**, and together they break a rule.
- **Know why row locks fail:** their write sets don't overlap, so they never conflict.
- **Two remedies:** broad locking of the rows a check reads, and materialising conflicts for rows that don't exist yet.

### Detailed technical breakdown

**Step 1: Write skew and broad row locking**

1. **Write skew:** two transactions read the same shared data, decide it's safe to proceed, and each update a *different* row. Together they violate an invariant.
2. **Why standard row locks don't help:** each transaction locks only the row it modifies. The locks don't overlap, so both commit.
3. Example: an emergency room must always have **at least one doctor on call**.
   - Dr. Oz and Dr. Toboggan are both on call. Each has a comedic reason to leave.
   - Both check simultaneously, see two doctors on call, and each sets themselves inactive.
   - Each locks only their own row, so both writes succeed. **Zero doctors** are on call.
4. **Fix:** before updating, **lock every row involved in the invariant check** (all rows where the doctor is active). The first transaction to acquire both locks proceeds. The second blocks, then re-reads and sees one doctor left.

**Step 2: Phantom writes and materialising conflicts**

1. **Phantom:** the conflict is about a row that **doesn't exist yet**. There's nothing to lock at check time.
2. Example: a bakery inventory has rows for cookies (bought by Jordan) and pie (bought by Trump). Both try to claim the **last cupcake** at the same moment. There is no cupcake row, so both **insert** one (cupcake for Jordan, cupcake for Trump), and the cupcake is double-sold.
3. **Fix: materialise the conflict.** Pre-create placeholder rows (a "cupcake" row) so there is a physical row to lock. Jordan locks it first and fills in his details, and Trump's transaction can't double-book.

```mermaid
sequenceDiagram
  participant Oz as Tx Dr. Oz
  participant DB as on_call table
  participant To as Tx Dr. Toboggan
  Oz->>DB: SELECT count(*) WHERE on_call (=2)
  To->>DB: SELECT count(*) WHERE on_call (=2)
  Oz->>DB: lock own row, then UPDATE Oz SET on_call=false
  To->>DB: lock own row, then UPDATE Toboggan SET on_call=false
  Note over DB: Locks never overlapped: 0 doctors on call
  Note over Oz,To: Fix: lock ALL on_call rows read by the check (SELECT ... FOR UPDATE)
```

The bug lives between the read and the write. Locks only on the write set cannot see it.

### Trade-offs, bottlenecks & solutions

| Anomaly | Why snapshot isolation misses it | Fix | Cost |
| --- | --- | --- | --- |
| Write skew | Each transaction writes a different row | Lock every row read by the invariant check | Less write concurrency |
| Phantom write | The conflicting row doesn't exist at check time | Materialise conflicts (placeholder rows) | Schema pollution; must predict conflicts |
| General case | Hard to find all such checks by hand | Serializable isolation (2PL, SSI, serial execution) | Throughput (L11 to L13) |

### Beyond the lecture

- *Addition:* In SQL the broad lock is `SELECT ... FOR UPDATE` on the rows the check reads. Remember it doesn't lock rows that don't exist yet, which is why phantoms need more.
- *Addition:* Materialising conflicts is a last resort. Prefer **unique constraints** (e.g. `UNIQUE(item_id)` on a claims table) or **SERIALIZABLE** isolation, which handle phantoms automatically.
- *Addition:* Classic interview cases: meeting-room booking, username claims, double-spending, and "at least one on-call". All are write skew or phantoms.

**Key terms:** write skew · invariant · phantom write · broad row locking (`SELECT FOR UPDATE`) · materialising conflicts

## 11. Achieving ACID: Serial Execution

[Watch L11](https://www.youtube.com/watch?v=kN_rOaNZBng) · 6:05

The simplest route to full serializability is to run transactions one at a time on one core. That only works if each transaction is very fast, which means data in RAM and logic in stored procedures.

### Core concepts & architectural goals

- **Serializability with zero locking:** there is no concurrency, so there are no race conditions.
- **Keep the single thread busy:** remove disk waits and network waits from the transaction path.
- **Accept constraints:** RAM-sized data, short transactions, and logic deployed into the database.

### Detailed technical breakdown

**Step 1: Run every transaction on one core**

1. Multi-threaded locking (2PL, L12) is complex and slows throughput under concurrency.
2. **Actual serial execution:** modern CPUs are fast enough to route **every** transaction through **a single CPU core**, one after another. Race conditions become impossible by construction.
3. Real-world example: **VoltDB** (see L34).

**Step 2: Remove disk I/O with in-memory storage**

1. One thread means a slow operation **stalls the whole queue**. Spinning-disk seeks would back everything up.
2. Keep the whole dataset in **RAM**: hash maps for O(1) point lookups, balanced trees (red-black, AVL) for range queries.
3. Example: Jordan's drawing of a slow seeking disk arm next to instant RAM lookups.
4. **New trade-off:**
   - RAM is **expensive and capacity-limited**.
   - RAM is **volatile**, so durability needs a **WAL on disk**, which puts some disk I/O back in the path.

**Step 3: Remove network time with stored procedures**

1. Even in memory, shipping long SQL scripts from app servers on every request wastes bandwidth and **leaves the single core waiting** for the payload.
2. **Stored procedures:** precompile the transaction logic and store it on the database. Clients send only **small parameters**.
3. Example: sending a \~**2 KB** SQL script (e.g. `subscribe_to_channel.sql` or an inventory update) versus sending **two 32-bit integers** (product ID, quantity).
4. **Downside:** stored procedures add developer friction. They are hard to keep in **version control**, hard to **test** and **deploy**, and awkward to keep in sync across **replicas**.

```mermaid
flowchart LR
  C1[App server] -->|"call proc(id, qty)"| Q[Transaction queue]
  C2[App server] -->|"call proc(id, qty)"| Q
  Q --> CPU[Single CPU core<br/>one transaction at a time]
  CPU <--> RAM[(Dataset in RAM<br/>hash maps / trees)]
  CPU --> WAL[(WAL on disk<br/>for durability)]
```

Correctness comes from the single core. Speed comes from RAM plus stored procedures, and durability from the WAL.

### Trade-offs, bottlenecks & solutions

| Bottleneck | Solution | Cost |
| --- | --- | --- |
| Lock overhead and races | One core, serial execution | Throughput capped by one core per partition |
| Disk seeks stall the queue | Whole dataset in RAM | Expensive; limited capacity, so more partitions |
| RAM volatility | WAL on disk | Some disk I/O back in the path |
| Network payload stalls | Stored procedures | Version control, testing, deployment friction |
| One slow transaction blocks all | Keep transactions tiny | No long-running or interactive transactions |

### Beyond the lecture

- *Addition:* **Redis** is the most common real-world single-threaded engine (L54). Its `MULTI`/`EXEC` blocks and Lua scripts are the stored-procedure equivalent.
- *Addition:* To scale past one core, partition the data so each partition has its own serial thread. That is fast until a transaction spans partitions, which needs coordination (2PC, L26) and loses most of the speed.
- *Addition:* This model fits high-rate, short operations such as counters, leaderboards, order matching and session state. It does not fit analytics.

**Key terms:** actual serial execution · single-threaded engine · in-memory database · WAL · stored procedures · network payload latency · developer friction

## 12. Database Internals: Two Phase Locking

[Watch L12](https://www.youtube.com/watch?v=gB7qazeSD3k) · 10:31

Two-phase locking (2PL) makes transactions serializable by holding shared locks for reads and exclusive locks for writes. It pays for that with lock contention, deadlocks and expensive range locking.

### Core concepts & architectural goals

- **Pessimistic concurrency control:** assume conflicts happen and lock before acting.
- **Allow concurrent readers** while serialising writers.
- **Handle deadlocks** created by lock upgrades.
- **Prevent phantoms** by locking ranges, not just rows.

### Detailed technical breakdown

**Step 1: Shared vs. exclusive locks**

1. Before CPUs were fast enough for serial execution, databases used locks to get serializability across threads.
2. **Naive lock:** one exclusive lock for both reads and writes. Readers block other readers even though reads change nothing.
3. **2PL with two modes:**
   - **Shared (reader) lock:** many transactions can hold it on the same row at once.
   - **Exclusive (writer) lock:** a writer must wait until **every** shared lock on the row is released, then holds the row alone.
   - The "two phases": a transaction only **acquires** locks while it runs (growing phase) and **releases** them all at commit or abort (shrinking phase). This keeps read-modify-write logic valid.
4. Example: rows holding users' shopping carts, Jordan's cart and Snoop Dogg's cart.

**Step 2: Lock upgrades cause deadlocks**

1. Two transactions each hold a **shared** lock on the same rows, and both try to **upgrade** to exclusive. Neither can proceed, because each waits on the other's reader lock.
2. Example: Jordan and Snoop each read the other's cart to copy items. Both take shared locks on **both** carts. Both then try to write, and they **deadlock**.
3. **Fix: deadlock detection.** The engine tracks a wait-for graph, finds the cycle, **aborts and rolls back** one transaction, lets the other finish, then **retries** the aborted one.

**Step 3: Phantoms need predicate locks**

1. Row-level 2PL only protects rows that **exist**. If the "modify" step **inserts** a new row, nothing was locked.
2. Example: a **6:00 PM flexibility class** has a cap of **3** and **2** enrolled. Jordan and a friend both count 2, both insert themselves, and the class ends up with **4**.
3. **Fix: predicate locks.** Lock all **existing and future** rows matching a condition, e.g. `class_name = 'flexibility' AND class_time = '6:00'`.
4. **Still broken:** evaluating predicate locks on **unindexed** columns means scanning large amounts of data on every lock check.

**Step 4: Index-range locking**

1. Use an existing **sorted index** (e.g. on `class_name`) and lock a **broader key range** in O(log N).
2. Example: lock **all "flexibility" classes** rather than precisely the 6:00 PM slot.
3. **New trade-off: over-locking.** Someone enrolling in the unrelated **7:00 PM** flexibility class is now blocked too.

```mermaid
sequenceDiagram
  participant J as Tx Jordan
  participant CJ as Cart: Jordan
  participant CS as Cart: Snoop
  participant S as Tx Snoop
  J->>CJ: shared lock (read)
  J->>CS: shared lock (read)
  S->>CJ: shared lock (read)
  S->>CS: shared lock (read)
  J->>CJ: request exclusive (waits for Snoop's shared lock)
  S->>CS: request exclusive (waits for Jordan's shared lock)
  Note over J,S: Cycle in the wait-for graph: detector aborts one, retries it later
```

Shared-to-exclusive upgrades on overlapping rows are the classic 2PL deadlock.

### Trade-offs, bottlenecks & solutions

| Problem | Fix | Cost |
| --- | --- | --- |
| Readers blocking readers | Shared vs. exclusive modes | Writers wait for all readers |
| Lock-upgrade deadlocks | Wait-for-graph detection; abort and retry | Wasted work; latency spikes |
| Phantoms (inserts) | Predicate locks | Expensive to evaluate on unindexed columns |
| Predicate evaluation cost | Index-range locks | Over-locking blocks unrelated transactions |
| Overall | Pessimistic: locks even when no conflict | Throughput loss under contention and long transactions |

### Beyond the lecture

- *Addition:* The precise term is **strict 2PL**: all locks are held until commit. Plain 2PL may release earlier, which risks cascading aborts.
- *Addition:* MySQL InnoDB's SERIALIZABLE level and its "gap" and "next-key" locks are index-range locking in practice.
- *Addition:* To reduce deadlocks, always lock rows in a **consistent order** (e.g. by primary key) and keep transactions short.

**Key terms:** two-phase locking (strict 2PL) · shared lock · exclusive lock · lock upgrade · deadlock · wait-for graph · phantom · predicate lock · index-range lock · over-locking

## 13. Serializable Snapshot Isolation

[Watch L13](https://www.youtube.com/watch?v=4TAKYRzm_dA) · 8:28

Serializable snapshot isolation (SSI) reaches serializability optimistically. Transactions read lock-free snapshots, and the database aborts any transaction whose reads were invalidated by a concurrent commit.

### Core concepts & architectural goals

- **Optimistic concurrency control (OCC):** assume conflicts are rare, check at commit.
- **Non-blocking reads** from snapshots (built on L9).
- **Track read-write dependencies** so invalidated premises are detected.
- **Abort and retry** instead of waiting on locks.

### Detailed technical breakdown

**Step 1: Pessimistic locking is overkill, so go optimistic**

1. 2PL takes reader and writer locks on **everything**, even though most transactions are independent and never collide. Defensive locking wastes throughput.
2. **SSI:** let transactions run freely against a consistent snapshot. Track dependencies in the background, and **abort only if** a real conflict or invalidated premise is found **before commit**.

**Step 2: Case 1, an uncommitted write existed when you read**

1. Reading the committed value while another transaction is mid-write on that row means acting on something about to change.
2. Example: Kate Upton's row says she likes Jordan (`likes_jordan = true`).
   - A later transaction is midway through changing it to `false` and has not committed.
   - Jordan reads the committed value (`true`) and plans to add her to his DMs table. The database records that **an uncommitted write was pending on that row**.
3. **Uncommitted write tracking:** at Jordan's commit, the database checks whether that pending write committed. It did (`false`), so **Jordan's transaction aborts** and retries. On retry he targets Karina Kopp instead.

**Step 3: Case 2, the row changes after you read**

1. Case 1 only catches writes that were **already in flight** at read time. If nothing was pending when you read, but someone **commits a change before you finish**, Case 1 misses it.
2. Example: both Kate Upton and Karina Kopp like Jordan. Jordan runs **three transactions** sending DMs, all premised on "Kate likes me". When they read, no writes are pending. Then Kate flips to `false` and **commits** before they finish.
3. **Read-dependency tracking (premise validation):** each row keeps a list of **in-flight transactions that read it as a premise**. When Kate's write commits, the database checks the list and **aborts all three** dependent transactions, which retry against the new state.

```mermaid
sequenceDiagram
  participant J as Jordan Tx 1-3
  participant R as Row: Kate likes Jordan
  participant K as Kate's Tx
  J->>R: read true (row records J1, J2, J3 as readers)
  K->>R: write false
  K->>R: COMMIT
  R-->>J: premise invalidated: abort J1, J2, J3
  J->>R: retry: read false, proceed differently
```

Nothing is ever locked. The cost is paid in aborted and retried work when conflicts do happen.

### Trade-offs, bottlenecks & solutions

| Situation | SSI behaviour | Better choice |
| --- | --- | --- |
| Mostly disjoint writes (users editing their own profiles) | Few aborts, no locking, high throughput | SSI |
| Read-heavy with occasional writes | Readers never block | SSI |
| High contention on one key (shared counter) | Constant aborts and retries (thrashing) | 2PL or atomic increments |
| Long transactions | Higher chance of being invalidated | Shorten them, or use 2PL |

### Beyond the lecture

- *Addition:* PostgreSQL's `SERIALIZABLE` level is SSI (since 9.1). Your app **must retry** on serialization failures (SQLSTATE `40001`). Interviewers like hearing that.
- *Addition:* Optimistic vs. pessimistic is a general pattern. The same idea appears as version-number checks ("compare-and-set") in key-value stores and ORMs.
- *Addition:* Rule of thumb: optimistic wins when conflicts are below a few percent, and pessimistic wins when they're frequent.

**Key terms:** optimistic concurrency control · serializable snapshot isolation · uncommitted-write tracking · read-dependency (premise) tracking · abort and retry · contention

## 14. Column Oriented Storage (with Parquet!)

[Watch L14](https://www.youtube.com/watch?v=Zt7rqtJ3uWA) · 13:03

Storing each column contiguously makes analytics read only the columns they need and compress very well. The price is slow single-row writes, which an LSM-style write buffer fixes.

### Core concepts & architectural goals

- **OLTP vs. OLAP:** row layout suits fetching whole records, and column layout suits aggregating one field across millions of rows.
- **Minimise I/O and network bandwidth** for analytical scans.
- **Compress aggressively:** similar values stored together compress far better.
- **Skip irrelevant data** using per-chunk metadata.
- **Keep writes tolerable** despite the column layout.

### Detailed technical breakdown

**Step 1: Row layout hurts analytics, so store columns together**

1. **Row-oriented** storage writes every field of a record together in file blocks. That's ideal for **OLTP**, for example Facebook loading an entire profile in one read.
2. For **OLAP** (average, min or max of one metric over millions of rows), row layout drags every unneeded attribute off disk.
3. **Column-oriented** storage keeps all values of **one column** contiguously, such as all names in one file and all companies in another. An analytic query reads only the column files it needs.
4. Example: a table of `name`, `email`, `company`, with companies ranked jokingly by prestige (Google, Amazon, Jane Street, "top-tier" Albertsons). All the company values sit together on disk.

**Step 2: Bitmap + run-length encoding (RLE)**

1. Raw repetitive values across millions of rows still waste disk and bandwidth.
2. For a column with a **small set of repeated values**:
   - Build a **bitmap per distinct value**: 1 where the row has that value, 0 otherwise.
   - **Run-length encode** the bitmap by storing the lengths of alternating runs of 0s and 1s.
3. Example: Jordan's nightclub rejections over **7 nights** (values 1 to 5). Nights 1 to 3 had 3 rejections, nights 4 to 5 had 1, night 6 had 5, night 7 had 2.
   - The bitmap for value **1** is `0 0 0 1 1 0 0`, which RLE stores as **3, 2, 2** (3 zeros, 2 ones, 2 zeros).
   - The bitmap for value **5** is `0 0 0 0 0 1 0`, stored as **5, 1, 1**.
4. Benefits: smaller files, less network transfer, and data that fits in the **CPU cache**.

**Step 3: Dictionary compression for strings**

1. Repeating multi-byte strings across thousands of rows bloats storage.
2. Map each distinct string to a small integer code in a lookup dictionary.
3. Example: 5 club names (Lavo, Marquee, Ligne, 1OAK, The DL). Five values fit in **3 bits** (2³ = 8 states), so `000` = Lavo, `001` = Marquee, and so on, instead of full text.

**Step 4: Chunk metadata and predicate pushdown (Parquet)**

1. Filtering still means reading a whole column file.
2. **Apache Parquet** splits each column into **chunks** that store summary metadata (**min, max, sum, avg**).
3. **Predicate pushdown:** the engine checks the filter against the chunk metadata and **skips chunks that cannot match**.
4. Example: for `WHERE column_1 > 60`, chunk 2's max is 55, so chunk 2 is skipped without being read.

**Step 5: Fix slow writes with an LSM buffer**

1. Every column file must keep **the same row order**, so values line up across columns.
2. Inserting one row means writing into dozens of column files and shifting sorted offsets, which is very slow.
3. **Fix:** buffer incoming rows in an **in-memory balanced tree (memtable)**. When it fills, **flush sorted columnar files in bulk**. Random writes become sequential flushes.

```mermaid
flowchart TB
  subgraph RowStore["Row-oriented file"]
    r1["Jordan | j@x | Google"]
    r2["Sam | s@x | Amazon"]
  end
  subgraph ColStore["Column-oriented files"]
    c1["name: Jordan, Sam, ..."]
    c2["email: j@x, s@x, ..."]
    c3["company: Google, Amazon, ...<br/>dictionary + RLE compressed"]
  end
  Q["SELECT company, count(*)"] -->|reads only| c3
  W["Row inserts"] --> MT["Memtable (RAM)"] -->|bulk flush| ColStore
```

Analytics touch one column file. Writes are buffered in RAM and flushed together.

### Trade-offs, bottlenecks & solutions

| Issue | Solution | Cost |
| --- | --- | --- |
| Analytics read unneeded fields | Column-oriented files | Single-row reads touch many files |
| Repetitive values waste space | Bitmap + RLE | Only effective for low-cardinality columns |
| Repeated strings | Dictionary encoding | Dictionary lookup on read |
| Full-column scans | Chunk metadata, predicate pushdown | Metadata maintenance |
| Single-row writes across many files | LSM memtable, bulk flush | Recent writes sit in RAM until flushed |

### Beyond the lecture

- *Addition:* Columnar engines: **Parquet and ORC** (file formats), **BigQuery, Snowflake, Redshift, ClickHouse, DuckDB** (engines). Use them for analytics, not as your OLTP store.
- *Addition:* Columnar engines also use **vectorised execution**, processing a batch of column values per CPU instruction, which is a big part of their speed.
- *Addition:* A typical design pattern is OLTP database, then CDC or ETL (L42), then a columnar warehouse or lake for analytics.

**Key terms:** row vs. column storage · OLTP vs. OLAP · bitmap encoding · run-length encoding · dictionary compression · predicate pushdown · Apache Parquet · LSM write buffering

## 15. Data Serialization Frameworks - You Should Be Using Them

[Watch L15](https://www.youtube.com/watch?v=E7Gk8etqkgU) · 11:34

Binary serialization formats replace repeated field names with tiny tags or schemas. Payloads get smaller and typed, and schemas can evolve without breaking old readers.

### Core concepts & architectural goals

- **Encode objects for the wire and disk** compactly.
- **Data locality for an entity:** keep a logical record in one place.
- **Type safety:** the schema is documentation and a contract.
- **Schema evolution:** forward and backward compatibility across service versions.

### Detailed technical breakdown

**Step 1: Relational tables scatter an entity**

1. Apps constantly encode objects to send between app servers and databases, such as a `person` with name, attractiveness rating and a girlfriend reference.
2. Normalized SQL splits an entity across rows and tables linked by **primary and foreign keys**. Getting one logical record needs joins, e.g. a separate `youtube_videos` table keyed by user ID. There is **no locality**.
3. Example: the person row's `girlfriend` field is just an ID pointing to another row (Karina Kopp), so reading one record means several lookups.

**Step 2: JSON / XML keep the entity together**

1. Denormalized, human-readable key-value text puts all of a record's fields in one structure.
2. Example: `{"person": {"name": "Jordan", "attractiveness": 10, "girlfriend": "Karina Kopp"}}`.
3. **Broken:**
   - Every record **repeats the same key strings** (`name`, `attractiveness`, `girlfriend`), which wastes disk and bandwidth.
   - **Weak typing.** JSON can't distinguish integer widths or types precisely.

**Step 3: Binary formats with field tags (Protocol Buffers, Thrift)**

1. Define a **typed schema** where each field gets a small **numeric tag**: 1 = name, 2 = attractiveness, 3 = girlfriend.
2. Records are encoded as a **compact binary byte stream** with tags instead of names.
3. **Schema evolution rules:**
   - Add new fields (e.g. `net_worth`) as **optional** or with **defaults**.
   - **Forward compatibility:** old code ignores tags it doesn't know.
   - **Backward compatibility:** new code handles old records that lack the new field.
4. **Broken:** schemas must be **defined and compiled up front**. That doesn't fit pipelines ingesting data whose schema changes on the fly from external sources.

**Step 4: Dynamic schemas with Apache Avro**

1. Avro has **no numeric tags**. The data is written with a **writer schema**, whose versions are stored in a **schema registry/database**.
2. At read time, Avro performs **reader/writer schema resolution**:
   - Match fields by **name**.
   - **Drop** writer fields the reader doesn't want.
   - Fill **missing** reader fields with **defaults**.
3. Example: server A writes with schema A (`name`, `net_worth`). Server B reads expecting schema B (`name`, `attractiveness`). Avro keeps `name`, ignores `net_worth`, and sets `attractiveness` to its default (0).

```mermaid
flowchart LR
  subgraph JSON["JSON: names on every record"]
    j["name:Jordan, attractiveness:10, girlfriend:..."]
  end
  subgraph PB["Protobuf / Thrift: numeric tags"]
    p["1:Jordan 2:10 3:..."]
  end
  subgraph AV["Avro: schema resolution at read"]
    w["Writer schema A<br/>name, net_worth"] --> res{"match by name<br/>drop extras<br/>default missing"}
    res --> r["Reader schema B<br/>name, attractiveness=0"]
  end
  JSON -->|strip names| PB -->|drop tags,<br/>dynamic schemas| AV
```

Each step removes overhead or rigidity from the one before.

### Trade-offs, bottlenecks & solutions

| Format | Strength | Weakness |
| --- | --- | --- |
| Normalized SQL rows | No duplication | Entity scattered; joins needed |
| JSON / XML | Human-readable, self-describing | Repeated keys inflate size; weak types |
| Protobuf / Thrift | Compact, typed, versioned by tags | Schema compiled up front; binary isn't human-readable; CPU to encode/decode |
| Avro | Dynamic schemas; resolution at read; ideal for pipelines | Needs a schema registry; writer schema must travel with or alongside the data |

### Beyond the lecture

- *Addition:* Golden rules for Protobuf evolution: **never reuse or renumber a tag**, mark removed fields `reserved`, and never change a field's type.
- *Addition:* Typical uses: Protobuf with **gRPC** for service-to-service APIs, Avro with the **Confluent Schema Registry** for Kafka topics, and JSON for public/browser APIs where readability matters.
- *Addition:* Columnar files (L14 Parquet) and row-oriented binary (Avro) solve different problems: Parquet for analytics at rest, Avro for records in motion.

**Key terms:** serialization · JSON/XML overhead · binary encoding · field tags · type safety · forward/backward compatibility · Protocol Buffers · Thrift · Apache Avro · reader/writer schema resolution

## 16. Intro to Replication - Systems Design "Need to Knows"

[Watch L16](https://www.youtube.com/watch?v=FIPCDRRBGz4) · 11:26

Replication keeps copies of the data on several machines for durability, throughput and locality. You then choose when a write counts as done (sync vs. async) and what to ship (statements, WAL bytes or logical rows).

### Core concepts & architectural goals

- **Redundancy:** no data loss or downtime when a node dies.
- **Read throughput:** spread reads across copies.
- **Geographic locality:** serve users from a nearby replica.
- **Choose a consistency/latency point:** synchronous vs. asynchronous propagation.
- **Choose a replication-log format** that is deterministic and portable.

### Detailed technical breakdown

**Step 1: One database node is fragile and far away**

1. A single node serving everyone has four problems:
   - **Total data loss** if its disk dies.
   - **Downtime** during maintenance.
   - **Capped throughput.**
   - **High latency** for distant users.
2. Example: spilling coffee on the only database machine. Meanwhile, Australian users wait on round-trips to a US server.

**Step 2: Replicate**

1. Keep copies of the dataset on multiple servers across regions (US, Europe, APAC).
2. Benefits:
   - **Redundancy:** traffic fails over to surviving replicas.
   - **Throughput:** reads are divided across nodes.
   - **Locality:** an Australian replica keeps queries off the undersea cables.

**Step 3: When is a write done? Synchronous vs. asynchronous**

1. **Synchronous:** the primary waits until **every replica** acknowledges before telling the client "success". That gives **strong consistency**, but every write waits on cross-ocean round-trips, which is unacceptably slow.
2. **Asynchronous:** acknowledge immediately and replicate in the background. That gives **eventual consistency**: fast writes, but a lagging replica can serve **stale** data for a while.
3. Example: write `x = 4`.
   - Sync blocks until Australia and Europe confirm.
   - Async returns at once, and a reader hitting a lagging replica can still see `x = 3`.

**Step 4: What to ship to replicas**

1. **Statement-based replication:** replay raw SQL (`INSERT INTO ...`). It **breaks** with non-deterministic functions like `NOW()` or `RAND()`, so replicas diverge.
2. **WAL shipping:** copy exact **byte-level disk changes** ("write 'Jordan' at address 0x0AFF"). It **ties** replicas to an identical storage layout and database version, so you can't replicate, say, MySQL to PostgreSQL or upgrade nodes one at a time easily.
3. **Logical (row-based) replication log:** ship row-level changes by record ID ("row 1: set name = 'Jordan'"). It is **deterministic and engine/version-agnostic**, which makes it the most flexible.

```mermaid
sequenceDiagram
  participant C as Client
  participant P as Primary (US)
  participant EU as Replica (EU)
  participant AU as Replica (AU)
  Note over C,AU: Synchronous
  C->>P: write x=4
  P->>EU: replicate
  P->>AU: replicate
  EU-->>P: ack
  AU-->>P: ack (cross-ocean wait)
  P-->>C: OK (slow, consistent)
  Note over C,AU: Asynchronous
  C->>P: write x=4
  P-->>C: OK immediately
  P--)AU: replicate later (AU may still serve x=3)
```

Synchronous pays latency on every write. Asynchronous pays with a window of stale reads.

### Trade-offs, bottlenecks & solutions

| Choice | Gain | Cost |
| --- | --- | --- |
| Synchronous replication | Strong consistency; no committed-write loss on failover | Write latency = slowest replica; one dead replica blocks writes |
| Asynchronous replication | Fast writes; replicas can lag safely | Stale reads; committed writes can be lost on primary failure |
| Statement-based log | Compact | Non-determinism makes replicas diverge |
| WAL (physical) shipping | Exact copy, cheap | Same engine, version and layout required |
| Logical (row) log | Deterministic, portable (also feeds CDC, L42) | Larger than statements for bulk updates |

### Beyond the lecture

- *Addition:* The practical middle ground is **semi-synchronous** replication: wait for **one** replica (often in the same region), and replicate to the rest asynchronously. Many production MySQL and PostgreSQL setups use it.
- *Addition:* PostgreSQL offers both physical streaming replication (WAL) and logical replication. MySQL's binlog supports statement, row, or mixed format, and row format is recommended.
- *Addition:* Replication protects against hardware failure, **not** against bad writes such as `DELETE`s, which replicate instantly. You still need backups and point-in-time recovery.

**Key terms:** replication · redundancy/fault tolerance · synchronous (strong consistency) · asynchronous (eventual consistency) · replication lag · statement-based replication · WAL shipping · logical replication log

## 17. Dealing with Stale Reads - Make Your App Better

[Watch L17](https://www.youtube.com/watch?v=Y29yuEoBmjM) · 10:23

You don't need global strong consistency to make an eventually consistent system feel correct. Three targeted guarantees (read-your-writes, monotonic reads, consistent prefix) remove the anomalies users actually notice.

### Core concepts & architectural goals

- **Keep async replication** for low write latency across data centers.
- **Fix only the user-visible anomalies** with routing, not with global coordination.
- **Respect causality:** effects must never appear before their causes.

### Detailed technical breakdown

**Step 1: Read-after-write consistency (read your own writes)**

1. Global apps (US, Europe, Australia) replicate asynchronously, because strong consistency across oceans makes writes too slow.
2. **Anomaly:** a user writes to one node, refreshes, and reads a replica that hasn't caught up, so the update appears to have failed.
3. **Fix:** for a short window after a write (e.g. **10 seconds**), route **that user's** reads to the **leader**, or to a replica known to have applied writes at or after that timestamp.
4. Example: changing a Facebook status from "single" to "in a relationship". If a stale replica shows "single", your partner thinks you're hiding something. Pinning your reads to the up-to-date node for 10 seconds fixes it. Everyone else can keep reading eventually consistent replicas.

**Step 2: Monotonic reads**

1. Read-your-writes protects your own updates. But consecutive reads that bounce between replicas with **different lag** can make time appear to go **backward**.
2. Example: a group chat with messages 1 to 3 ("hey guys", "let's hang out", "I'm free today").
   - Refresh 1 hits a fully updated replica and shows message 3.
   - Refresh 2 hits a laggier replica and shows only up to message 2.
   - Refresh 3 hits an even older one and shows only message 1. The chat appears to run in reverse.
3. **Fix:** **pin each user to one replica**, e.g. `user_id % num_replicas`. That replica may lag, but the user never sees time go backward.

**Step 3: Consistent prefix reads across partitions**

1. Pinning works within one partition, but large datasets are **partitioned** across machines, and each partition replicates with **independent delays**.
2. Example: a group chat split across two partitions. "Want to grab lunch?" lands on partition 1, and the reply "sure" lands on partition 2. If partition 2's replica updates first, a third user sees "sure" with no question, which breaks causal context.
3. **Fix:** **co-locate causally dependent writes** (a message and its replies) on the **same partition**. Within one partition, writes are applied in order, so replicas show them in true causal order.

```mermaid
flowchart TB
  subgraph RYW["Read-your-writes"]
    u1["User just wrote"] -->|"next ~10 s"| L["Leader / caught-up replica"]
  end
  subgraph MR["Monotonic reads"]
    u2["User 42"] -->|"42 % N"| RP["Always the same replica"]
  end
  subgraph CP["Consistent prefix"]
    q["'Lunch?'"] --> P1["Same partition"]
    a["'sure' (reply)"] --> P1
  end
```

Each guarantee is a routing rule, so none of them needs cross-node coordination.

### Trade-offs, bottlenecks & solutions

| Anomaly | Example | Fix | Cost |
| --- | --- | --- | --- |
| Stale own write | Status still shows "single" | Route the writer's reads to the leader for \~10 s | Extra leader load |
| Time goes backward | Chat messages disappear on refresh | Sticky replica per user (`user_id % N`) | Uneven load; failover breaks stickiness |
| Effect before cause | Reply visible without the question | Co-locate causally related writes on one partition | Constrains the partitioning scheme |
| All of the above, globally | (none) | Strong consistency (sync replication or consensus) | Rejected: too slow across regions |

### Beyond the lecture

- *Addition:* A more precise read-your-writes approach: the client remembers the **log position (LSN) or timestamp of its last write** and only reads from replicas that have caught up to it. MongoDB's causal sessions and many proxies do this.
- *Addition:* Read-your-writes across devices (phone writes, laptop reads) needs the "last write" marker to live server-side, keyed by user, not in one client.
- *Addition:* These are client-centric "session guarantees" (alongside writes-follow-reads). Naming them in an interview signals depth.

**Key terms:** eventual consistency · replication lag · read-after-write consistency · monotonic reads · sticky replica · consistent prefix reads · causal dependency · partitioning

## 18. Single Leader Replication - how it works

[Watch L18](https://www.youtube.com/watch?v=8h-a7TsXw28) · 12:09

With a single leader, all writes go to one node and reads can go to any follower. There are no write conflicts, but write throughput is capped at one machine and leader failover is where everything goes wrong.

### Core concepts & architectural goals

- **No write conflicts:** one node orders every write.
- **Scale reads** by adding followers.
- **Survive node loss** through redundant copies.
- **Fail over safely** when the leader dies.

### Detailed technical breakdown

**Step 1: One leader, many followers**

1. Replication buys fault tolerance and read throughput. Multiple writers would conflict, so designate **one leader (primary)** and make the rest **followers (replicas)**.
2. **All writes** go to the leader. It appends them to a sequential **replication log** and broadcasts them (usually asynchronously) to followers.
3. **Reads** can go to the leader or any follower, so read capacity scales with follower count.
4. Example: one leader plus two followers roughly **triples read throughput "for free"**. If one data center gets nuked, copies survive elsewhere.

**Step 2: Follower failure is easy; leader failure is hard**

1. **Follower recovery:** every follower tracks its **last processed log position**. After a reboot it asks the leader only for the missing entries (e.g. entries **51 to 70**) and catches up.
2. **Leader failure:** automated **failover** must promote a follower. That introduces three failure modes:
   - **False failure detection (network partition):** a follower with a flaky link concludes the leader is dead and triggers an unnecessary failover while the real leader is still healthy and accepting writes.
   - **Lost unreplicated writes:** the leader had logged up to **80**, but followers only received up to **70** asynchronously. Promoting a follower **permanently discards writes 71 to 80**.
   - **Split brain:** the old leader comes back after a follower was promoted. **Two nodes** both think they're leader and accept **diverging writes**, which corrupts data.
3. **What's needed:** **distributed consensus** (Raft or Paxos, L29 to L30), heartbeats and **fencing tokens** (epoch numbers) so a **majority quorum** agrees on exactly one leader.

```mermaid
sequenceDiagram
  participant L as Leader (log to 80)
  participant F1 as Follower 1 (log to 70)
  participant F2 as Follower 2 (log to 70)
  L->>F1: entries 1..70 (async)
  L->>F2: entries 1..70 (async)
  Note over L: crashes holding 71..80
  F1->>F1: promoted to leader (71..80 lost)
  L-->>L: restarts, still thinks it's leader
  Note over L,F1: Split brain without fencing:<br/>two leaders accept diverging writes
```

Async replication plus naive failover loses acknowledged writes and can create two leaders.

### Trade-offs, bottlenecks & solutions

| Problem | Fix | Remaining cost |
| --- | --- | --- |
| Write conflicts | Single leader orders all writes | Write throughput capped by one machine |
| Read scaling | Add followers | Follower reads may be stale (L17) |
| Follower crash | Resume from last log position | Catch-up time |
| False failure detection | Timeouts tuned; consensus on failure | Slower failover |
| Lost unreplicated writes | Sync/semi-sync to at least one follower | Higher write latency |
| Split brain | Consensus plus fencing tokens / epochs | Coordination infrastructure (ZooKeeper, etcd) |

### Beyond the lecture

- *Addition:* This is the default topology for PostgreSQL, MySQL, MongoDB replica sets and Redis. Managed services (RDS, Cloud SQL) automate failover, but the lost-write window still exists with async replicas.
- *Addition:* **Fencing token:** every new leader gets a higher epoch number, and storage rejects writes carrying an older epoch, so a returning old leader can't do damage.
- *Addition:* A design default worth stating: single leader with semi-sync replication to one standby, plus async read replicas. It covers most products until write volume forces sharding (L25).

**Key terms:** leader (primary) · follower (replica) · replication log · log position · failover · false failure detection · split brain · fencing token / epoch · distributed consensus

## 19. Multi Leader Replication - chaos

[Watch L19](https://www.youtube.com/watch?v=tffuvQtiTwY) · 13:38

With multiple leaders, each region accepts writes locally, so latency and write throughput are good. The cost is that concurrent writes on different leaders conflict, and wall-clock timestamps can't be trusted to settle them.

### Core concepts & architectural goals

- **Low write latency** for far-away users.
- **Higher write throughput** than a single leader.
- **A replication topology** that survives node failures without loops or reordering.
- **Conflict handling:** avoid conflicts or resolve them, and know why clocks fail at this.

### Detailed technical breakdown

**Step 1: Multiple leaders, local writes**

1. A single leader caps write throughput, and far-away users (Europe, Africa, APAC) pay **cross-ocean latency** on every write to a North American leader.
2. **Multi-leader:** put a leader in each region. Clients write to their **nearest** leader, and leaders replicate to each other and to their followers **asynchronously**.
3. Example: a European user writes to the European leader instead of crossing undersea cables to North America.

**Step 2: Topologies, infinite loops and causality**

1. Leaders need a topology for passing writes between them:
   - **Circle:** writes pass around a ring. **One dead node** (someone trips on a power cord) **halts propagation** for everyone.
   - **Star:** outer leaders route through a central hub. It survives outer-node failures, but **if the hub dies, nothing flows**.
   - **All-to-all:** every leader talks to every other. It **survives node failures** but introduces loops and ordering problems.
2. **Infinite loops:** tag each replication log entry with the **IDs of nodes that have already seen it**, so nobody re-broadcasts it forever.
3. **Causality violations in all-to-all:** a **dependent write B** can reach a node **before the write A** it depends on, because paths have different delays. That requires explicit causal tracking.

**Step 3: Conflicts: avoid them or resolve them (and why clocks lie)**

1. Two clients updating the **same record on different leaders** at the same time will **conflict**.
2. **Conflict avoidance:** route all writes for a given key or user to **one designated leader**. It works, but it gives back the regional-latency gain for far-away users and limits throughput.
3. **Last-write-wins (LWW)** by timestamp:
   - **Sender (client) timestamps:** users can manipulate them, e.g. set the device clock **77 years ahead** and win every conflict forever.
   - **Leader/receiver timestamps:** servers keep time with **quartz crystal oscillators**, which **drift** with temperature and weather (clock skew).
   - **NTP** (syncing to GPS-backed time servers) helps, but network delay can make a local clock **jump backward**, which **silently loses writes**.

```mermaid
flowchart LR
  subgraph Circle
    A1((US)) --> B1((EU)) --> C1((APAC)) --> A1
  end
  subgraph Star
    H((Hub)) --- A2((US))
    H --- B2((EU))
    H --- C2((APAC))
  end
  subgraph AllToAll["All-to-all"]
    A3((US)) <--> B3((EU))
    B3 <--> C3((APAC))
    A3 <--> C3
  end
```

The circle dies with any node, the star dies with its hub, and all-to-all survives failures but can deliver writes out of causal order.

### Trade-offs, bottlenecks & solutions

| Problem | Option | Cost |
| --- | --- | --- |
| Write latency for distant users | Regional leaders | Concurrent-write conflicts |
| Propagation path | Circle / star / all-to-all | Single points of failure, or causal reordering |
| Re-broadcast loops | Node IDs in log entries | Small metadata overhead |
| Conflicts | Conflict avoidance (home leader per key) | Loses the latency benefit for some users |
| Conflicts | Last-write-wins by timestamp | Silent data loss from skew, manipulation, NTP jumps |
| Real resolution | Version vectors, siblings, CRDTs (L20, L21) | Complexity |

### Beyond the lecture

- *Addition:* Multi-leader shows up in multi-region databases (e.g. MySQL Group Replication in multi-primary mode, some CouchDB setups) and in **offline-first apps**: every device is a "leader" that syncs later. Collaborative editors (Google Docs, Figma) face the same problem.
- *Addition:* Most teams avoid true multi-leader writes and instead use a **home region per user** (conflict avoidance), which is simpler to reason about.
- *Addition:* Never use LWW for data where every write matters (money, counters, carts). It's acceptable for "latest value wins" fields such as a profile picture.

**Key terms:** multi-leader replication · circle / star / all-to-all topology · replication loop · causality violation · conflict avoidance · last-write-wins · clock skew · NTP

## 20. Dealing with Write Conflicts - What do you do?

[Watch L20](https://www.youtube.com/watch?v=sa4BJAFT8sU) · 11:24

Version vectors tell you whether two writes are ordered or concurrent. Once you know they are concurrent, you either keep both (siblings) or merge them automatically (CRDTs).

### Core concepts & architectural goals

- **Detect concurrency correctly**, without relying on wall-clock time.
- **Never silently drop data** on conflict.
- **Choose who merges:** the application/user, or the data type itself.

### Detailed technical breakdown

**Step 1: Why "keep the bigger value" is wrong**

1. **Concurrent writes** are writes made on different nodes **without knowledge of each other**, regardless of their timestamps.
2. Example: a counter replicated on two leaders. The left side does **3 increments** and the right side does **5**. Keeping the larger value (5) throws away 3. The correct merge is **8**.

**Step 2: Version vectors**

1. A single scalar can't tell "this came after that" from "these happened independently".
2. **Version vector:** each node keeps a vector with **one count per leader**, recording how many writes it has seen from each. Nodes exchange and merge vectors on sync.
3. **Reading vectors:**
   - **Ordered:** if every entry of A is greater than or equal to the matching entry of B, A **causally follows** B, and there is no conflict.
   - **Concurrent:** if the entries **cross** (A is bigger in one slot and B in another, e.g. `[1,0]` vs `[0,1]`), neither saw the other, so it is a true conflict.
4. Example: key "Jordan". One leader writes **"Jordan is cute"** and another writes **"Jordan is scary"**. The two vectors cross, which confirms concurrency.

**Step 3: Resolve with siblings or CRDTs**

1. Vectors **detect** conflicts. They don't decide the value.
2. **Storing siblings (application-level resolution):** keep **both** values (`Jordan: ["cute", "scary"]`). On the next read, return both to the app or user, who picks one. The loser is deleted.
3. **CRDTs:** data types that **merge concurrent writes automatically and deterministically** (L21).
4. Examples: sum the per-leader counts (3 + 5 = **8**), or take the **set union** of items added on different leaders.

```mermaid
flowchart LR
  V0["Start: [0,0]"] --> V1["Leader 1 writes 'cute'<br/>[1,0]"]
  V0 --> V2["Leader 2 writes 'scary'<br/>[0,1]"]
  V1 --> CMP{"Compare: 1>0 but 0<1<br/>vectors cross"}
  V2 --> CMP
  CMP -->|concurrent| S["Siblings: ['cute','scary']<br/>app/user picks"]
  CMP -->|or| CR["CRDT merge<br/>(e.g. counter sum, set union)"]
```

Crossed vectors mean "neither saw the other". That is the signal to merge, not overwrite.

### Trade-offs, bottlenecks & solutions

| Approach | Correct? | Cost |
| --- | --- | --- |
| Last-write-wins by clock (L19) | No: drops writes silently | Simple |
| Keep the larger value | No: drops increments | Simple |
| Version vectors (detection) | Yes, detects concurrency | O(number of leaders) metadata per key |
| Siblings | Yes, nothing lost | App/user must resolve; complexity leaks to clients |
| CRDTs | Yes, automatic merge | Only for data types with a defined merge |

### Beyond the lecture

- *Addition:* Amazon's original **Dynamo** shopping cart used version vectors plus siblings, and merged carts by union. That's why deleted items sometimes reappeared, which is the reason to read about OR-sets in L21.
- *Addition:* Riak exposes siblings directly. Cassandra deliberately chose LWW (L36) for simplicity.
- *Addition:* "Vector clocks" (one entry per client) and "version vectors" (one per replica) are often used interchangeably. Version vectors scale better because the replica count is small.

**Key terms:** concurrent writes · version vector · causal ordering · siblings · application-level resolution · CRDT

## 21. CRDTs - Stop Worrying About Write Conflicts

[Watch L21](https://www.youtube.com/watch?v=FG5Varj1Ows) · 16:29

CRDTs are data types whose replicas always converge to the same value with no coordination. Operation-based CRDTs are cheap but need a perfect network, while state-based CRDTs tolerate a messy network at the cost of bandwidth.

### Core concepts & architectural goals

- **Automatic, deterministic merging** of concurrent writes in multi-leader or leaderless systems.
- **No user intervention and no wall-clock time.**
- **Survive real networks** that drop, duplicate and reorder messages.
- **Support decrements and re-adds** correctly.

### Detailed technical breakdown

**Step 1: Operation-based CRDTs**

1. The previous lectures gave two imperfect answers: **LWW** (unreliable because of clock drift and NTP jumps) and **siblings** (they push merge work onto the app or user). CRDTs merge **inside the database**.
2. **Operation-based CRDT:** send only the **operation**, e.g. `Inc 0` ("increment slot 0 of the counter vector"). The payload is **O(1)** regardless of cluster size.
3. Examples:
   - Two leaders' shopping carts (Leader 1: ham, eggs; Leader 2: milk, cookies) should converge to `[ham, eggs, milk, cookies]`.
   - A counter kept as a vector: applying `Inc 0` updates the local vector, and `Inc 0` is sent to peers.
4. **Broken:** it requires a **reliable, causally ordered broadcast with no drops or duplicates**. Operations are **not idempotent**:
   - "add ham" delivered **5 times** adds **5 hams**.
   - "remove ham" arriving **before** "add ham" causes an error.

**Step 2: State-based CRDTs and gossip**

1. Real networks **drop, reorder and duplicate** packets, which breaks operation-based assumptions.
2. **State-based CRDT:** send the **entire local state** and combine it with a custom **merge function** that is:
   - **Commutative:** the order of arrival doesn't matter.
   - **Associative:** grouping doesn't matter.
   - **Idempotent:** receiving the same state twice changes nothing.
3. **Gossip protocol:** because merges are that forgiving, nodes spread state epidemically. Each round, a node "infects" a couple of random peers, who infect others.
4. Example: Leader 1 sends its whole counter vector to Leader 2, which merges it into its own (element-wise max). Receiving A before B, or A twice, makes no difference.
5. **Broken:** state payloads **grow** as the structure grows, and gossip gives **no deterministic bound** on when a given node receives an update.

**Step 3: Concrete CRDTs: PN-counter and OR-set**

1. **Naive set problem:** keep an "adds" set and a "removes" set. Once an element is in removes, **re-adding it is ignored forever**.
2. **PN-counter (positive-negative):** to support decrements, keep **two vectors**, an increment vector and a decrement vector. Value = sum(increments) minus sum(decrements). Example: increments sum to **5**, decrements to **1**, so the value is **4**.
3. **Observed-remove set (OR-set):** tag every add with a **unique random ID**. A remove deletes only the **tags it has observed**.
4. Example: ham is added on Leader 1 with tag **123** and on Leader 2 with tag **241**. Deleting `ham:123` moves tag 123 to removes, but `ham:241` remains, so ham is still present, and re-adds work cleanly.

```mermaid
flowchart TB
  subgraph OP["Operation-based"]
    o1["Send: Inc slot 0<br/>O(1) payload"] --> o2["Needs exactly-once,<br/>causally ordered delivery"]
  end
  subgraph ST["State-based"]
    s1["Send whole state<br/>e.g. [3,5]"] --> s2["merge = element-wise max<br/>commutative, associative, idempotent"]
    s2 --> s3["Safe over gossip:<br/>dupes and reordering OK"]
  end
  subgraph PN["PN-counter"]
    p1["P = [3,2] sum 5"] --> p3["value = 5 - 1 = 4"]
    p2["N = [1,0] sum 1"] --> p3
  end
```

Pick operation-based for bandwidth on a reliable channel, and state-based when the network misbehaves.

### Trade-offs, bottlenecks & solutions

| Variant | Network needed | Payload | Weakness |
| --- | --- | --- | --- |
| Operation-based | Reliable, exactly-once, causal order | O(1) per op | Breaks on drops, duplicates, reordering |
| State-based | Any (gossip OK) | Whole state, grows over time | Bandwidth; no delivery-time bound |
| Naive add/remove set | Any | Small | Can't re-add a removed element |
| OR-set | Any | Tags per element | Tag metadata grows; needs garbage collection |
| PN-counter | Any | 2 vectors (one slot per node) | Grows with node count |

### Beyond the lecture

- *Addition:* "Delta-state" CRDTs are a production compromise: send only the recently changed part of the state, keeping state-based safety with near-operation bandwidth.
- *Addition:* Real uses: Riak data types, Redis Enterprise active-active, Azure Cosmos DB conflict resolution, and collaborative editors (Yjs, Automerge) that use sequence CRDTs.
- *Addition:* CRDTs guarantee convergence, not that the merged result matches business rules. Two users can both buy the "last" item and the counter goes to -1. Invariants still need coordination.

**Key terms:** CRDT · operation-based CRDT · state-based CRDT · commutative / associative / idempotent merge · gossip protocol · PN-counter · G-counter · OR-set · tombstones

## 22. Leaderless Replication Introduction

[Watch L22](https://www.youtube.com/watch?v=Jy4Cm2WEZVg) · 10:51

Leaderless replication lets clients read from and write to several replicas directly, so there's no leader to bottleneck or fail over. Stale replicas are repaired on read and by Merkle-tree anti-entropy in the background.

### Core concepts & architectural goals

- **No leader:** no write bottleneck and no failover procedure.
- **High write availability:** any reachable replica can accept writes.
- **Convergence:** stale replicas must catch up, both for hot keys and for cold keys.
- **Cheap comparison:** find differences between replicas without scanning everything.

### Detailed technical breakdown

**Step 1: Write to many nodes; repair on read**

1. Single-leader and multi-leader setups bottleneck writes on leaders and need complex failover. Leaderless systems (**Cassandra, Riak**) drop the leader. Clients send reads and writes to **multiple replicas at once**.
2. A write goes to several replicas with a **version number**. Replicas accept it and bump their version for that key.
3. Example: Kate Upton writes `Jordan = cute` with **version 21** to two of three databases. Databases 1 and 2 update to v21. Database 3 is unreachable and keeps `Jordan = ugly` at **v20**.
4. **Broken:** replicas that missed a write serve stale data.
5. **Read repair:** Jordan reads from several nodes, compares versions, uses the newest (v21 `cute`), and **writes it back** asynchronously to the stale node (Database 3).
6. **Still broken:** read repair is reactive. It only fixes keys someone reads. **Rarely read rows stay stale indefinitely.**

**Step 2: Background anti-entropy**

1. **Anti-entropy:** a continuous background process where nodes compare datasets with each other and exchange missing updates.
2. **Broken (naive version):** comparing whole tables row by row is an **O(N)** scan that floods disk I/O and the network.

**Step 3: Merkle trees for cheap comparison**

1. Each node builds a **Merkle tree**: leaves hash individual rows (or ranges), and each parent hashes its children's hashes, up to a single **root hash**.
2. Comparing two nodes:
   - **Roots equal:** the datasets are identical, so **nothing is sent**.
   - **Roots differ:** descend only into **mismatched branches** to find the exact differing rows in **O(log N)** steps.
3. Example: node A has `a=10, b=45, c=63, d=7` and node B has `a=10, b=9, c=63, d=7`.
   - The roots differ.
   - Branch (c, d) matches on both sides (hash 463 = 463), so skip it.
   - Branch (a, b) differs, so descend: `a` matches, `b` differs.
   - Only row `b` is sent over the network.

```mermaid
flowchart TB
  R["Root hash<br/>A ≠ B"] --> L["hash(a,b)<br/>differs"]
  R --> Rt["hash(c,d)<br/>463 = 463, skip"]
  L --> a["a=10<br/>match"]
  L --> b["b: 45 vs 9<br/>send this row"]
  Rt --> c["c=63"]
  Rt --> d["d=7"]
```

Only the mismatched path is walked, so finding one differing row costs O(log N) comparisons.

### Trade-offs, bottlenecks & solutions

| Problem | Fix | Cost |
| --- | --- | --- |
| Leader bottleneck and failover | No leader; write to several replicas | Concurrent-write conflicts are possible |
| Replica misses a write | Version numbers per key | Version metadata |
| Stale hot keys | Read repair | Extra write on reads that find staleness |
| Stale cold keys | Background anti-entropy | Background CPU and network |
| O(N) comparison | Merkle trees | Trees must be rebuilt or maintained as data changes |

### Beyond the lecture

- *Addition:* This is the **Dynamo** design (2007): Cassandra, Riak, ScyllaDB and DynamoDB's internals descend from it.
- *Addition:* A third catch-up mechanism, **hinted handoff**, appears in L23: a healthy node holds writes for a dead replica and forwards them when it returns.
- *Addition:* Merkle trees also power Git, blockchains and data-sync tools such as rsync-style diffing. It's the general answer to "how do two machines find what differs cheaply?"

**Key terms:** leaderless replication · version number · read repair · anti-entropy · Merkle tree · root hash

## 23. Quorums - Leaderless Replication Continued

[Watch L23](https://www.youtube.com/watch?v=DAONthD50g0) · 10:50

If write acknowledgments (W) plus read responses (R) exceed the replica count (N), every read overlaps at least one up-to-date replica. Races, partial failures and sloppy quorums still mean quorums are not strong consistency.

### Core concepts & architectural goals

- **See the latest write immediately**, without waiting for background repair.
- **Tune consistency vs. latency** through W and R.
- **Know the edge cases** that break the guarantee.

### Detailed technical breakdown

**Step 1: The quorum rule W + R > N**

1. In leaderless replication, writes propagate asynchronously, so reads can be stale until read repair or anti-entropy catch up. The question is whether reads and writes can be structured so a read is **guaranteed** to see the latest write.
2. Definitions:
   - **N** = number of replicas for a key.
   - **W** = acknowledgments required for a write to succeed.
   - **R** = replicas queried on a read.
3. If **W + R > N**, the set of nodes written and the set of nodes read **must share at least one node**. That's the pigeonhole principle.
4. Example: **N = 5, W = 3, R = 3**. Since 3 + 3 = 6 > 5, even if two of the nodes read are stale, the third must hold the new version. The highest **version number** wins.
5. **But:** overlap is not the same as strong consistency, because edge cases break it.

**Step 2: Edge cases that break the guarantee**

1. **Race conditions:** N = 3, W = 2, R = 2. Three concurrent writers send updates to all nodes. Because of network delays, the writes arrive **in different orders** on each node. Replicas disagree on the latest value, so two clients reading **different pairs** get conflicting answers.
2. **Partial write failures:** N = 3, W = 2, R = 2. An update from `x = 6` to `x = 10` succeeds on node 1 but fails on node 2. It never reached W, so it **failed**, yet node 1 **still holds 10**.
   - A client reading nodes 1 + 3 sees **10**.
   - A client reading nodes 2 + 3 sees **6**.
   - Readers disagree about an uncommitted value.
3. **Sloppy quorums and hinted handoff:** when the home cluster (e.g. the **US**) is down, a **sloppy quorum** accepts writes on healthy nodes elsewhere (e.g. **APAC**). When the US recovers, local quorum reads **miss** those writes until **hinted handoff** forwards them back home.

```mermaid
flowchart LR
  subgraph N5["N = 5 replicas"]
    n1((1)):::w
    n2((2)):::w
    n3((3)):::wr
    n4((4)):::r
    n5((5)):::r
  end
  W["Write: W=3<br/>nodes 1,2,3"] --> n1 & n2 & n3
  R["Read: R=3<br/>nodes 3,4,5"] --> n3 & n4 & n5
  classDef w fill:#dbeafe
  classDef r fill:#fde68a
  classDef wr fill:#bbf7d0
```

Node 3 is in both sets. Any W=3 and R=3 choice on 5 nodes must overlap somewhere.

### Trade-offs, bottlenecks & solutions

| Setting / issue | Effect | Mitigation |
| --- | --- | --- |
| W + R > N | Read set overlaps the latest write | Base rule |
| High W (e.g. W = N) | Durable writes, but a single dead node blocks writes | Lower W, sloppy quorum |
| High R | Slower reads | Lower R for read-heavy, stale-tolerant data |
| Concurrent writes race | Replicas disagree on the latest value | Version vectors, LWW, CRDTs |
| Failed partial writes | Readers see uncommitted values | Read repair eventually; no rollback in Dynamo-style systems |
| Sloppy quorum | Writes land off-home; home reads miss them | Hinted handoff |

### Beyond the lecture

- *Addition:* Common settings: **N=3, W=2, R=2** (balanced), **W=1, R=N** (fast writes), **W=N, R=1** (fast reads). Cassandra exposes these as consistency levels (`ONE`, `QUORUM`, `LOCAL_QUORUM`, `ALL`).
- *Addition:* For true linearizability you need consensus (L28 to L30), not quorums. Leaderless quorums suit write-heavy, failure-tolerant data such as social feeds, activity logs and IoT, not bank balances.
- *Addition:* `LOCAL_QUORUM` in multi-region Cassandra keeps quorum latency inside one data center. That's a frequent interview detail.

**Key terms:** quorum read/write · N, W, R · W + R > N · quorum race condition · failed partial write · sloppy quorum · hinted handoff

## 24. Replication Summarized in 9 Minutes

[Watch L24](https://www.youtube.com/watch?v=uvRcYQ8fdMs) · 9:05

There is no best replication topology. Single-leader avoids conflicts, multi-leader buys regional write speed, and leaderless removes failover. Each pays in a different currency.

### Core concepts & architectural goals

- **Why replicate:** durability, read throughput, geographic latency.
- **Choose a topology** by what the application values: simple consistency, write throughput, or availability.
- **Know each topology's failure modes** and the tools that patch them.

### Detailed technical breakdown

**Step 1: Why replicate**

1. One database server is a **single point of failure** (disk corruption, a destroyed data center), caps throughput, and is far from global users.
2. Copy the data across servers and regions.
3. Example: spilled coffee, or a nuked US data center. Put replicas in **India or Australia** to serve users locally and multiply read capacity.
4. Next question: with many nodes, **how are writes routed and synchronised?**

**Step 2: Single leader (L18)**

1. All writes go to one leader, and reads can go to any follower.
2. **Pros:** no write conflicts at all.
3. **Cons:** a write throughput bottleneck. Leader failover risks **split brain** or **lost unreplicated writes**. A failed follower catches up easily from the log.

**Step 3: Multi-leader (L19 to L21)**

1. Single leader limits writes and makes distant users pay cross-ocean latency.
2. A leader per region means users write to the nearest one.
3. **Cons:** concurrent-write conflicts. Wall clocks are unreliable (skew), so resolve with **siblings** (app/user picks) or **CRDTs** (automatic merge).

**Step 4: Leaderless and quorums (L22 to L23)**

1. Leader-based designs need complex failover.
2. No leaders: write to **W** nodes and read from **R** nodes with **W + R > N**. Catch-up via **version numbers, read repair and Merkle-tree anti-entropy**.
3. **Cons:** reads are slower (they poll several nodes), and concurrent-write conflicts can still occur.

```mermaid
flowchart TB
  Q{"What does the app need most?"}
  Q -->|"Simple, correct writes;<br/>reads can scale out"| SL["Single leader<br/>+ no conflicts<br/>- write cap, risky failover"]
  Q -->|"Fast writes in<br/>every region"| ML["Multi-leader<br/>+ local writes<br/>- conflicts: siblings / CRDTs"]
  Q -->|"Always writable,<br/>no failover"| LL["Leaderless + quorums<br/>+ high availability<br/>- slower reads, weak consistency"]
```

Use this as the decision tree when an interviewer asks "how would you replicate this?"

### Trade-offs, bottlenecks & solutions

| Topology | Write throughput | Conflicts | Failure handling | Typical systems |
| --- | --- | --- | --- | --- |
| Single leader | One node | None | Failover; split-brain and lost-write risk | PostgreSQL, MySQL, MongoDB |
| Multi-leader | One leader per region | Yes; siblings or CRDTs | Other leaders keep going | Multi-region and offline-first apps, CouchDB |
| Leaderless | Any W nodes | Yes; version vectors, LWW, CRDTs | No failover; read repair, anti-entropy, hinted handoff | Cassandra, Riak, DynamoDB |

### Beyond the lecture

- *Addition:* A fourth option the course covers next is **consensus-based replication** (Raft or Paxos per partition: Spanner, CockroachDB, etcd). It gives strong consistency with automatic, safe failover, paying with majority round-trips on every write.
- *Addition:* Async replication is unavoidable across regions at scale, which is why version vectors, quorums, CRDTs and the session guarantees (L17) exist.
- *Addition:* Interview framing: state the read/write ratio, the consistency need per data type (balances vs. likes) and the region spread, then pick the topology per data type rather than one for the whole system.

**Key terms:** single-leader · multi-leader · leaderless · quorum (W + R > N) · version vectors / siblings · CRDT · read repair · anti-entropy · Merkle tree

## 25. Introduction to Partitioning

[Watch L25](https://www.youtube.com/watch?v=Bt8ZMC_Yuys) · 10:55

Partitioning (sharding) splits data across machines when one machine can't hold it. You then trade range-query locality against even load, and cheap writes against cheap secondary-index reads.

### Core concepts & architectural goals

- **Scale storage and throughput** past one machine (replication alone can't, since every replica holds everything).
- **Deterministic placement:** know which node holds a key.
- **Even load:** avoid hot spots.
- **Secondary indexes** that still work across shards.

### Detailed technical breakdown

**Step 1: Data outgrows one machine**

1. A successful startup's database grows to **hundreds of terabytes** and clogs a single server.
2. **Replication doesn't help:** every replica must still hold the **entire** dataset.
3. **Partitioning / sharding:** split the data into chunks on different nodes.
4. **Random placement fails:** if keys are scattered randomly, reads don't know where to look.

**Step 2: Range-based partitioning and hot spots**

1. Assign **key ranges** to nodes: A to C on node 1, D to F on node 2, ..., X to Z on node N.
2. Example: people's **first names** and how much cash is in their wallet. Alphabetically adjacent names live together, so **range queries hit one machine** with no network hops.
3. **Broken: skew and hot spots.** In an American dataset, almost no names start with X to Z (node N sits idle), while A to C is flooded and needs splitting again.

**Step 3: Hash-range partitioning**

1. Pass each key through a **hash function** into a uniform numeric range (e.g. **1 to 1000**), and give each node a slice (1 to 250, 251 to 500, ..., 751 to 1000).
2. Example: store `Jordan = 10`. `hash("Jordan") = 821`, so it goes to the node owning **751 to 1000**.
3. **Gain:** a good hash spreads keys evenly, so there are no alphabetical hot spots.
4. **Broken:**
   - Hashing destroys order, so **range queries** must hit many nodes.
   - **Single-key hot spots** still happen, e.g. millions of comments on one **Cristiano Ronaldo** Instagram post.

**Step 4: Secondary indexes, local vs. global**

1. Setup: **NBA players** partitioned by **name**, but the app also queries by **height**.
2. **Local secondary index:** each shard indexes only its own rows by height.
   - Shard 1: Muggsy 5'3", Allen 6'0", Ja 6'3". Shard 2: De'Aaron 6'3", Vincent 6'6", LeBron 6'9".
   - **Pro:** a write touches **one node**.
   - **Con:** a height query must **scatter-gather** across **every** shard.
3. **Global secondary index:** the height index is itself partitioned **by height**. Shard 1 holds everyone **≤ 6'3"** and shard 2 holds **≥ 6'4"**.
   - **Pro:** "all 6'3" players" hits **one** node.
   - **Con:** writes span nodes. Inserting **Dwyane Wade (6'3")**, whose name hashes to shard 2 but whose height entry belongs on shard 1, means writing **two machines**. If one write fails, data and index disagree permanently, so you need **distributed transactions (2PC, L26)**.

```mermaid
flowchart TB
  subgraph Local["Local secondary index"]
    LS1["Shard 1<br/>rows: Muggsy, Allen, Ja<br/>+ its own height index"]
    LS2["Shard 2<br/>rows: De'Aaron, Vincent, LeBron<br/>+ its own height index"]
    LQ["Query height=6'3"] -->|scatter| LS1 & LS2
  end
  subgraph Global["Global secondary index"]
    GS1["Index shard: ≤ 6'3"]
    GS2["Index shard: ≥ 6'4"]
    GQ["Query height=6'3"] -->|one node| GS1
    GW["Insert Wade, 6 ft 3"] -->|row| D2["Data shard 2"]
    GW -->|index entry| GS1
  end
```

Local indexes put the cost on reads, and global indexes put it on writes.

### Trade-offs, bottlenecks & solutions

| Choice | Strength | Weakness |
| --- | --- | --- |
| Range partitioning | Range queries hit one node; locality | Hot spots from skewed keys |
| Hash-range partitioning | Even distribution | Range queries scatter; single hot keys remain |
| Local secondary index | Single-node writes | Scatter-gather reads |
| Global secondary index | Single-node reads | Multi-node writes need 2PC |

### Beyond the lecture

- *Addition:* For a single **hot key** (a celebrity post), split it artificially by appending a suffix (`post123#0..#9`) and fan in on read, or cache it (L51).
- *Addition:* **Compound partition keys** combine both worlds, e.g. Cassandra's `PRIMARY KEY ((user_id), created_at)`: hash on user for spread, sorted by time within a user for range scans.
- *Addition:* DynamoDB's global secondary indexes are updated asynchronously (eventually consistent) precisely to avoid 2PC. That is a common real-world compromise.

**Key terms:** partitioning / sharding · range partitioning · hash-range partitioning · skew · hot spot · local secondary index · global secondary index · scatter-gather · distributed transaction

## 26. Two Phase Commit - Distributed Transactions

[Watch L26](https://www.youtube.com/watch?v=7DoT2sTGulc) · 8:19

Two-phase commit (2PC) makes a write that spans several nodes atomic: every participant commits or all abort. It's a blocking protocol with a coordinator single point of failure, so good designs avoid needing it.

### Core concepts & architectural goals

- **Atomicity across nodes** for cross-partition writes and global-index updates (L25).
- **Prevent permanent partial writes.** Unlike temporary staleness, these never heal on their own.
- **Durable decisions** that survive coordinator crashes.
- **Understand the cost:** locks held across network round-trips.

### Detailed technical breakdown

**Step 1: Multi-node writes can half-succeed**

1. In sharded databases one logical operation may write to several nodes, e.g. a row on node 1 and its **global secondary index** entry on node 2.
2. If node 1 succeeds and node 2 fails (network drop, **full disk**, constraint violation), the database is **partially updated**. That corruption persists forever, which is worse than eventual consistency.
3. **Two-phase commit** enforces atomicity across heterogeneous nodes: everyone commits, or everyone aborts.

**Step 2: Phase 1, prepare (voting)**

1. A **coordinator** (an app server or transaction manager) orchestrates the protocol.
2. It sends **PREPARE** ("are you ready?") to every **participant** (node 1, node 2).
3. Each participant runs local pre-commit checks:
   - Validates the transaction logic and constraints.
   - Writes the changes to its **local WAL**.
   - Acquires **exclusive row locks**.
   - If it can safely commit, it **keeps holding the locks** and votes **OK**.
4. Example: Jordan's tongue-in-cheek line that phase 1 is telling your partner "I'm ready to commit". In database terms, if node 1 votes OK but node 2 votes **NO** (or times out on a lock conflict), the coordinator logs **ABORT** and tells node 1 to roll back and **release its locks**.

**Step 3: Phase 2, commit, anchored by the coordinator's log**

1. A participant that voted OK **cannot commit on its own**: someone else may have voted NO. It must wait for the decision.
2. If **all** vote OK, the coordinator writes **COMMIT** to its own **durable commit log**. That record is the **point of no return**.
3. The coordinator broadcasts COMMIT. Participants write the commit to their WAL, apply the changes, **release locks**, and reply **DONE/ACK**.
4. If the coordinator crashes **after** logging COMMIT, it rereads its log on reboot and resends COMMIT.

**Step 4: Why 2PC hurts in practice**

1. **Coordinator failure (single point of failure):** if it dies after votes are cast but **before** the decision is sent, participants sit **holding exclusive locks indefinitely**, and those rows are untouchable.
2. **Participant failure:** if a participant dies after voting OK, the coordinator must keep retrying COMMIT until it recovers.
3. **Latency:** at least **two network round-trips** (prepare, vote, commit, ack), with locks held across them, which cuts throughput drastically.

```mermaid
sequenceDiagram
  participant Co as Coordinator
  participant N1 as Node 1 (row)
  participant N2 as Node 2 (global index)
  Co->>N1: PREPARE
  Co->>N2: PREPARE
  N1->>N1: validate, WAL, lock rows
  N2->>N2: validate, WAL, lock rows
  N1-->>Co: OK
  N2-->>Co: OK
  Co->>Co: write COMMIT to log (point of no return)
  Co->>N1: COMMIT
  Co->>N2: COMMIT
  N1-->>Co: ACK (locks released)
  N2-->>Co: ACK (locks released)
  Note over Co,N2: If Co dies between votes and COMMIT,<br/>N1/N2 hold locks indefinitely
```

The coordinator's log entry is the single fact that decides the outcome. Until it reaches participants, their rows stay locked.

### Trade-offs, bottlenecks & solutions

| Problem | Effect | Mitigation |
| --- | --- | --- |
| Partial multi-node writes | Permanent inconsistency | 2PC |
| Coordinator crash mid-protocol | Participants blocked holding locks | Durable coordinator log; replicate the coordinator via consensus |
| Participant crash after OK | Coordinator retries indefinitely | Participant recovers from its WAL and asks for the decision |
| Two round-trips + held locks | Low throughput, high latency | Avoid cross-partition writes: choose shard keys and co-locate related data |

### Beyond the lecture

- *Addition:* Modern systems (Spanner, CockroachDB) run 2PC **on top of Raft/Paxos groups**, so the "coordinator" and "participants" are each replicated and can't block forever.
- *Addition:* In microservices, the usual alternative is the **saga pattern**: a chain of local transactions with compensating actions, plus the **transactional outbox** to publish events reliably. It is eventually consistent, but non-blocking.
- *Addition:* Don't confuse **2PC** (two-phase commit, atomic commit) with **2PL** (two-phase locking, isolation, L12).

**Key terms:** two-phase commit · coordinator · participant · prepare/vote phase · commit phase · commit log (point of no return) · blocking protocol · saga (addition)

## 27. Consistent Hashing - Rebalancing Partitions

[Watch L27](https://www.youtube.com/watch?v=z-xxLoJAfmY) · 11:53

> **Reconstructed section.** YouTube has no transcript for this video, so Gemini Notebook could not import it. This section is built from the lecture title, Jordan's treatment of consistent hashing in L57 (Step 3), and the standard material. Watch the video to confirm his specific examples.

Consistent hashing places nodes and keys on the same hash ring, so adding or removing a node moves only the keys next to it, instead of reshuffling almost everything.

### Core concepts & architectural goals

- **Rebalance cheaply** when the cluster grows or shrinks, moving as little data as possible.
- **Keep routing deterministic:** any client can compute which node owns a key.
- **Spread load evenly**, even with nodes of different sizes.

### Detailed technical breakdown

**Step 1: Why `hash(key) % N` breaks on resize**

1. With hash-range partitioning (L25), the simplest placement is `node = hash(key) % N`.
2. Add or remove one node, so N becomes N+1 or N-1, and nearly **every** key maps to a different node. Close to 100% of the data must move, and every cache built on that placement goes cold (L57).

**Step 2: The hash ring**

1. Hash both **nodes** (e.g. by IP) and **keys** into the same space and treat it as a circle (0 to 2³²-1, or 0° to 360°).
2. A key belongs to the **first node clockwise** from its position.
3. **Adding a node** between nodes A and B takes over only the keys between A and the new node. Everything else stays where it was.
4. **Removing a node** hands its keys to the next node clockwise. Again, only that slice moves.
5. On average only about **1/N of the keys** move per membership change.

**Step 3: Virtual nodes for even load**

1. With only a few physical nodes, ring positions are uneven, so some nodes own big arcs and get hot.
2. **Virtual nodes:** each physical node is placed at **many points** on the ring (e.g. 100 to 256 tokens).
3. Effects:
   - Load evens out statistically.
   - When a node leaves, its load is spread across **many** survivors instead of dumped on one neighbour.
   - Bigger machines can be given more virtual nodes (weighting).

**Step 4: Replication on the ring**

1. To store N replicas, place a key on the owning node **plus the next N-1 distinct physical nodes clockwise** (the "preference list").
2. This is how Dynamo-style systems (L22, L23) choose the replica set for quorum reads and writes.

```mermaid
flowchart LR
  subgraph Before["Ring with A, B, C"]
    k1["key k1"] -->|clockwise| B1["Node B"]
    k2["key k2"] -->|clockwise| C1["Node C"]
  end
  subgraph After["Add Node D between A and B"]
    k1b["key k1 (now before D)"] -->|clockwise| D2["Node D"]
    k2b["key k2"] -->|unchanged| C2["Node C"]
  end
  Before --> After
```

Only keys in the slice between A and the new node D move. With `% N`, almost all keys would move.

### Trade-offs, bottlenecks & solutions

| Problem | Solution | Cost |
| --- | --- | --- |
| `% N` remaps nearly all keys on resize | Hash ring: only neighbouring keys move | Ring metadata must be shared (gossip or coordination service) |
| Uneven arcs with few nodes | Virtual nodes | More metadata; more ranges to stream on rebalance |
| Node departure overloads one neighbour | Virtual nodes spread its load | Same |
| Heterogeneous hardware | Weight via vnode count | Manual tuning |
| Single hot key | Not solved by consistent hashing | Key splitting or caching (L25, L51) |

### Beyond the lecture

- *Addition:* Used by **Cassandra, DynamoDB, Riak**, Memcached client libraries (L54), and load balancers for sticky routing (L57).
- *Addition:* Alternatives worth naming: **rendezvous (highest-random-weight) hashing**, which needs no ring and moves minimal keys, and **fixed partitions** (e.g. Redis Cluster's 16,384 hash slots, L54), which move whole slots between nodes.
- *Addition:* Interview cue: whenever a design adds or removes cache or storage nodes, say "consistent hashing with virtual nodes" and explain the 1/N movement.

**Key terms:** hash ring · modulo hashing problem · clockwise ownership · rebalancing · virtual nodes (vnodes) · preference list · rendezvous hashing (addition) · fixed hash slots (addition)

## 28. Linearizable Databases

[Watch L28](https://www.youtube.com/watch?v=C_XLEeWUq3M) · 12:44

Linearizable storage behaves like a single copy: writes are totally ordered and reads never go back in time, even across failures. Timestamps and Lamport clocks can order writes, but only consensus-based total order broadcast delivers linearizability.

### Core concepts & architectural goals

- **A building block** for locks, leader election and unique constraints, all of which need a correct single source of truth.
- **A total order of writes** that every node agrees on.
- **Fault tolerance:** the order survives leader crashes.
- **No time-travel reads:** once a value is seen, an older one never appears.

### Detailed technical breakdown

**Step 1: Why we need it, and the single-leader log**

1. Higher-level abstractions (a distributed lock, leader election) need storage where writes are **totally ordered and fault-tolerant**. Otherwise state can revert and reads **go back in time**, breaking invariants.
2. Initial approach: single-leader replication orders writes by appending them to **one log** (write 1, 2, 3) that followers replay.
3. **Broken:** that only works if every write passes through one machine. Multi-leader and leaderless setups accept concurrent writes on many nodes.

**Step 2: Ordering across nodes: version vectors vs. Lamport clocks**

1. **Version vectors** track writes per replica, but their size grows **O(N)** with the replica count.
2. **Lamport clocks** use **O(1)** space: a pair `(counter, node_id)`.
   - Every client and node keeps a counter starting at 0.
   - On a write, the counter becomes `max(client_counter, node_counter) + 1`.
   - Sort by counter, and **break ties by node ID**, to get a **total order**.
3. Example:
   - Client 1 writes to A, giving **A1**.
   - Client 2 writes to B, giving **B1**, then writes to B again, giving **B2**.
   - Client 2 writes to A: max(1, 2) + 1, giving **A3**.
   - Client 1 writes to A: max(1, 3) + 1, giving **A4**.
   - The total order is **A1, B1, B2, A3, A4**.
4. **Broken:** a total order **after the fact** is still not linearizability.

**Step 3: Two ways reads still go back in time**

1. **Lamport clocks with multi-leader:** a client reads `X = 1` from the left node, then `X = 5` from the right node (higher timestamp, B1). It reads the left node again **before replication** arrives and sees `X = 1`. The client saw new, then old.
2. **Async single-leader:** a client writes `X = 5`, then `X = 10`, and reads both back from the leader. The leader crashes **before `X = 10` reaches a follower**. The follower is promoted and reads return `X = 5`. A confirmed write is **lost** and time **rewinds**. Standard async single-leader replication is not linearizable.

**Step 4: Total order broadcast via consensus**

1. **Total order broadcast:** every non-faulty node delivers the **same messages in the same order**.
2. It is implemented with **distributed consensus (Raft, Paxos)**. A write is agreed on by a **majority quorum** before it's acknowledged, so a leader crash can't lose it and reads never move backward (L29 to L31).

```mermaid
sequenceDiagram
  participant C as Client
  participant L as Leader
  participant F as Follower
  C->>L: write X=5
  L->>F: replicate X=5
  C->>L: write X=10 (ack'd before replication)
  C->>L: read: 10
  Note over L: crash before X=10 reaches F
  F->>F: promoted
  C->>F: read: 5  (time went backwards)
  Note over C,F: Fix: acknowledge only after a majority has the entry (consensus)
```

Acknowledging writes before a majority stores them is what lets time rewind.

### Trade-offs, bottlenecks & solutions

| Approach | Gives you | Fails at |
| --- | --- | --- |
| Single-leader log | Total order on one node | Async failover loses writes; time rewinds |
| Version vectors | Detect concurrency | O(N) size; no single total order |
| Lamport clocks | O(1) total order | Doesn't stop stale reads on lagging replicas |
| Total order broadcast (consensus) | Linearizable, fault-tolerant writes | Majority round-trip per write; leader is a throughput limit |

### Beyond the lecture

- *Addition:* **CAP theorem**, in the precise form: during a network partition, a system must choose between linearizability (C) and availability (A). Consensus-based stores choose C, and Dynamo-style stores choose A.
- *Addition:* Linearizable reads still need care. A leader must confirm it's still leader (a read-index check or lease) before serving a read, or it may serve stale data after being deposed.
- *Addition:* Use linearizable storage sparingly, for **metadata, locks, leader election and uniqueness**. Keep high-volume data in faster, weaker stores (L31).

**Key terms:** linearizability · total order · version vector (O(N)) · Lamport clock (O(1)) · time-travel read · total order broadcast · distributed consensus · CAP (addition)

## 29. Distributed Consensus - Raft Leader Election

[Watch L29](https://www.youtube.com/watch?v=Al2JNJBGG30) · 8:37

Raft elects exactly one leader per term. It uses randomized timeouts so elections don't collide, majority votes so two leaders can't win, and a log-completeness check so the winner holds every committed entry.

### Core concepts & architectural goals

- **A distributed, fault-tolerant log** as the basis of linearizable storage (L28).
- **Understandability:** Raft was designed to be easier to reason about than Paxos.
- **One leader per term**, with stale leaders fenced off.
- **A leader that never loses committed data.**

### Detailed technical breakdown

**Step 1: Heartbeats and randomized election timeouts**

1. Linearizable storage needs a **distributed log**. Raft splits consensus into **leader election** and **log replication** (L30).
2. The cluster has **one leader** and several **followers**. The leader sends periodic **heartbeats** tagged with its **term (epoch) number**, e.g. **term 28**.
3. **Problem:** when the leader crashes, heartbeats stop. If every follower reacted at the same instant, they'd all start elections at once. That is a **thundering herd** of competing candidates that split the vote.
4. **Fix: randomized election timeouts** (e.g. one follower waits 5 s, another 10 s). The follower whose timer expires first becomes a **candidate**, increments the term to **29**, and broadcasts a **vote request**.

**Step 2: Voting rules**

1. Other nodes may be in different states: the old leader, lagging followers, or nodes already in term 29.
2. Rules:
   - **Old leader:** sees term 29 > 28, recognises its term is obsolete, and **steps down** to follower.
   - **Follower on a lower term:** updates its term to 29. It votes **yes** only if the candidate's log is **at least as up to date** as its own, and **no** otherwise.
   - **Node already in term 29:** if it has already voted, or has seen a leader for term 29, it votes **no**.
3. **Winning:** a candidate needs **yes** votes from a **majority (quorum)** of the cluster.

**Step 3: Why it's safe**

1. **One leader per term:** any two majorities overlap, so two candidates can't both win the same term.
2. **Fencing:** term numbers act as **fencing tokens**. An isolated old leader still sending **term-28** writes is rejected by nodes that have moved to term 29.
3. **Complete logs:** nodes vote only for candidates whose logs are at least as complete as theirs, so the elected leader holds **every committed entry** and can backfill stale followers.

```mermaid
stateDiagram-v2
  [*] --> Follower
  Follower --> Candidate: election timeout (randomized)
  Candidate --> Candidate: split vote, new term
  Candidate --> Leader: majority of votes
  Candidate --> Follower: sees higher term / valid leader
  Leader --> Follower: sees higher term (stale leader steps down)
```

Every transition is driven by timeouts, vote counts, or a higher term number.

### Trade-offs, bottlenecks & solutions

| Problem | Raft's fix | Cost |
| --- | --- | --- |
| Simultaneous candidates (thundering herd) | Randomized election timeouts | Failover takes at least one timeout period |
| Two leaders | Majority votes; terms as fencing | Needs a majority alive: 2f+1 nodes tolerate f failures |
| Leader missing committed data | Vote only for an up-to-date log | Some candidates can never win |
| Stale leader writing | Reject lower-term messages | Brief unavailability during election |

### Beyond the lecture

- *Addition:* Cluster sizing: **3 nodes tolerate 1 failure, 5 tolerate 2**. Even sizes add cost without adding tolerance.
- *Addition:* Raft is used by **etcd** (Kubernetes, L60), **Consul**, **CockroachDB**, **TiKV**, and **Kafka's KRaft** mode. ZooKeeper uses the similar **Zab** protocol (L31).
- *Addition:* Typical timeouts are much shorter than the lecture's illustrative seconds: heartbeats around 50 to 100 ms and election timeouts around 150 to 300 ms in etcd-like systems.

**Key terms:** consensus · Raft · leader / follower / candidate · heartbeat · term (epoch) · randomized election timeout · vote quorum · log up-to-dateness · fencing token

## 30. Distributed Consensus - Raft Writes

[Watch L30](https://www.youtube.com/watch?v=FByzF2D_-KU) · 10:54

The Raft leader repairs each follower's log by stepping back until their logs agree, then sending only the suffix. An entry is committed once a majority holds it, which is why no future leader can lose it.

### Core concepts & architectural goals

- **Replicate client writes** to followers in order.
- **Repair stale or wrong follower logs** (e.g. after a leader died mid-write).
- **Save bandwidth:** never resend the whole log.
- **Commit safely:** a committed entry survives any future election.

### Detailed technical breakdown

**Step 1: Stale follower logs and the log-matching invariant**

1. After election, the leader must accept client writes and replicate them. Because replication is async, followers' logs may be **out of date or wrong**, for example if the previous leader died mid-write. The leader must **append new entries** and also **overwrite incorrect ones** on followers.
2. **Log-matching invariant:** given one leader per term, and given that successful writes fully backfill logs, **if two logs have the same term at the same index, they are identical at every earlier index**. The matching part is the **prefix**, and what follows is the **suffix**.
3. Example: a client sends write **d** in **term 22** ("d22"). The leader's log is `B20, c21, d22` at indexes 1 to 3. Rather than shipping its whole log, the leader proposes "**prefix = c21 at index 2**, **suffix = d22**". A follower that lacks c21 at index 2 answers **no**.

**Step 2: Step back until the logs agree**

1. After a "no", the leader can't force the write. It must find the **last point of agreement**.
2. **Index decrementing:** step the prefix back **one slot** and retry with a shorter prefix and a longer suffix.
3. When the follower finds a match, it **overwrites everything after it** with the leader's suffix.
4. Example:
   - The leader retries with "prefix B20 at index 1, suffix c21, d22".
   - The follower has B20 at index 1, so it matches. By the invariant, everything before is identical.
   - The follower replaces its bad index-2 entry with c21, appends d22, and answers **yes**.
   - A different follower that already has c21 accepts the **first** proposal immediately.

**Step 3: Commit on a majority**

1. A follower writing an entry to its log isn't enough. If the leader dies before a **majority** has it, the entry could be lost or overwritten by a future leader.
2. Once a **quorum** acknowledges, the leader **commits** the entry locally and tells followers to commit.
3. **Why safe:** every future leader needs a majority of votes, majorities overlap, and voters only elect up-to-date logs (L29). So any future leader holds every committed entry.
4. **Raft vs. 2PC:**
   - Raft gives linearizable, fault-tolerant storage, but all reads and writes bottleneck through one leader.
   - Raft replicates **identical (homogeneous)** logs across the copies of one partition.
   - **2PC (L26)** is still needed to coordinate **different (heterogeneous)** writes across **different partitions**.

```mermaid
sequenceDiagram
  participant L as Leader log: B20, c21, d22
  participant F as Follower log: B20, x19
  L->>F: prefix (idx 2, c21) + suffix [d22]
  F-->>L: NO (idx 2 is x19)
  L->>F: prefix (idx 1, B20) + suffix [c21, d22]
  F->>F: match at idx 1, overwrite idx 2+ with c21, d22
  F-->>L: YES
  Note over L: majority acked, commit d22, notify followers
```

The leader walks back one index per rejection and sends only what the follower is missing.

### Trade-offs, bottlenecks & solutions

| Problem | Fix | Cost |
| --- | --- | --- |
| Followers with stale or wrong entries | Leader overwrites from the first matching index | Uncommitted follower entries are discarded |
| Shipping full logs | Prefix check plus suffix only | Extra round-trips while stepping back |
| Losing acked writes on leader death | Commit only on majority acknowledgment | One majority round-trip per write |
| All traffic through one leader | Partition data into many Raft groups | Cross-group transactions need 2PC |

### Beyond the lecture

- *Addition:* Real Raft speeds up the step-back. A follower's rejection includes the conflicting term and its first index, so the leader can skip a whole term at once instead of one slot at a time.
- *Addition:* Logs can't grow forever. Raft uses **snapshots** (log compaction), and a far-behind follower is sent a snapshot instead of the entries.
- *Addition:* "Multi-Raft" (CockroachDB, TiKV) runs thousands of Raft groups, one per data range, to spread leadership and throughput across the cluster.

**Key terms:** log replication · log-matching invariant · prefix / suffix · log backfilling · index decrementing · quorum commit · homogeneous vs. heterogeneous writes · snapshot (addition)

## 31. What is ZooKeeper? - Coordination Services

[Watch L31](https://www.youtube.com/watch?v=F06tdYgcz_A) · 7:32

Consensus is too slow for application data, so put only critical cluster metadata in a small consensus-backed store like ZooKeeper or etcd. Its `sync` primitive lets followers serve linearizable reads.

### Core concepts & architectural goals

- **Separate data by criticality:** high-volume app data goes in fast, eventually consistent stores, and small but critical **metadata** goes in a linearizable store.
- **A single source of truth for the cluster:** server IPs, load-balancer routes, partition ranges, replication settings, who the leader is.
- **Scale reads** without giving up linearizability.

### Detailed technical breakdown

**Step 1: Consensus for metadata only**

1. Running posts, likes and comments through Raft or Zab is far too slow for production scale.
2. But backends depend on shared **configuration metadata**: server IPs, load-balancer routes, active partition ranges, replication schemes, leader identities. If that metadata has races, conflicts or stale reads, the whole system can fail catastrophically.
3. **Coordination service:** a small, strongly consistent key-value store built on consensus, e.g. **ZooKeeper (Zab)** or **etcd (Raft)**.
4. Example: user post history lives in eventually consistent **Cassandra or MongoDB**, while partition boundaries, node IPs and active leader IDs live in **ZooKeeper**.

**Step 2: Scaling reads with `sync`**

1. Reading only from the ZooKeeper **leader** is linearizable, but it bottlenecks the leader and removes read scaling.
2. Reading from **followers** scales, but a lagging follower serves **stale** data.
3. Example: a client reads `X = 5` (log index 1) from the leader, then reads a lagging follower still at index 0 (`X = 3`). Time goes backward, which violates linearizability.
4. **Fix: the `sync` primitive.**
   - The client sends `sync` to the leader.
   - The leader appends a **sync entry** to the distributed log (e.g. at index 2).
   - The client waits until its follower has **applied the log up to that entry**.
   - That follower is now caught up to the moment of the sync, so subsequent reads from it are linearizable, without loading the leader.

```mermaid
flowchart LR
  subgraph App["Application data (fast, eventual)"]
    CS[(Cassandra / MongoDB<br/>posts, likes, comments)]
  end
  subgraph Meta["Coordination service (linearizable)"]
    ZL[ZooKeeper leader]
    ZF1[Follower]
    ZF2[Follower]
    ZL --- ZF1
    ZL --- ZF2
  end
  Svc[App servers / load balancers] -->|bulk reads and writes| CS
  Svc -->|"who is leader? partition map? IPs?"| ZF1
  Svc -."sync, then read".-> ZF1
```

The bulky data never touches consensus. Only the small, critical metadata does.

### Trade-offs, bottlenecks & solutions

| Problem | Fix | Cost |
| --- | --- | --- |
| Consensus too slow for app data | Keep only metadata in the coordination service | Two kinds of store to operate |
| Metadata races and stale config | Linearizable store (Zab or Raft) | Low write throughput |
| Leader-only reads bottleneck | Read from followers | Possible staleness |
| Stale follower reads | `sync` before reading | One extra round-trip to the leader |

### Beyond the lecture

- *Addition:* Classic ZooKeeper recipes: **ephemeral znodes** for liveness and service discovery (they disappear when a session dies), **sequential znodes** for distributed locks and leader election, and **watches** for change notifications.
- *Addition:* Users of coordination services include Kafka (historically ZooKeeper, now KRaft), HBase and HDFS HA (L37, L38), and Kubernetes (etcd, L60).
- *Addition:* A distributed lock from ZooKeeper still needs **fencing tokens** (the znode version) when it guards an external resource. A paused client might otherwise believe it still holds the lock.

**Key terms:** coordination service · cluster metadata · ZooKeeper (Zab) · etcd (Raft) · stale configuration read · `sync` primitive · linearizable follower reads · ephemeral znode (addition)

## 32. SQL vs NoSQL - Who Wins?

[Watch L32](https://www.youtube.com/watch?v=YgTLqO54UOA) · 8:21

The real question is the data model, not the query language. Normalized (relational) data avoids duplicate writes but pays for joins. Denormalized (non-relational) data reads fast and locally but pays when shared data changes.

### Core concepts & architectural goals

- **Classify by data model:** normalized vs. denormalized, not "SQL syntax vs. not".
- **Read locality vs. write simplicity** is the core trade.
- **Match the model to the access pattern:** highly connected data vs. independent records.

### Detailed technical breakdown

**Step 1: Relational, normalized tables with foreign keys**

1. Judging databases by query syntax ("SQL vs NoSQL") is misleading. Judge them as **relational vs. non-relational** data models.
2. **Relational databases normalize** data: each entity is stored **exactly once** in its own table, linked by **foreign keys**.
3. Example: a transit network in three tables.
   - `trains`: Red Line, Blue Line, Pink Line.
   - `stations`: Broadway, Yankee Stadium, and a joke station name of Jordan's.
   - `train_stations`: a join table of foreign IDs for the **many-to-many** relationship.
4. **Broken:**
   - **Poor locality.** A join reads from several scattered places on disk, or across **network nodes** if tables are partitioned, which is slow.
   - Writes that touch several partitions need **distributed transactions (2PC)**.

**Step 2: Non-relational, denormalized records**

1. Store **self-contained records** where everything a query needs is co-located.
2. Example: key = train line, value = its embedded list of stations. `Red Line → [Broadway, Yankee Stadium, X]`, `Blue Line → [X]`, `Brown Line → [X]`.
3. **Broken:**
   - **Duplication.** If shared station X closes, you must update **every** line's record, possibly on different partitions. Distributed transactions come back.
   - You may load a **big record** just to read one small field.

```mermaid
flowchart LR
  subgraph Rel["Relational (normalized)"]
    T[trains] --- TS[train_stations] --- S[stations]
  end
  subgraph NoSQL["Non-relational (denormalized)"]
    R["Red Line: [Broadway, Yankee Stadium, X]"]
    B["Blue Line: [X]"]
    Br["Brown Line: [X]"]
  end
  Q1["Read a line's stations"] -->|3-table join| Rel
  Q1 -->|one record| NoSQL
  U1["Station X closes"] -->|1 row| Rel
  U1 -->|3 records, maybe 3 partitions| NoSQL
```

The same two operations cost the opposite amounts in each model.

### Trade-offs, bottlenecks & solutions

| Concern | Relational (normalized) | Non-relational (denormalized) |
| --- | --- | --- |
| Reads of a whole entity | Joins; poor locality | One record; excellent locality |
| Updating shared data | One row | Every copy; maybe multi-partition |
| Storage | No duplication | Duplicated data |
| Cross-partition writes | 2PC for joins across shards | 2PC when duplicated data spans shards |
| Best fit | Highly connected, many-to-many data | Independent, self-contained records |

### Beyond the lecture

- *Addition:* The labels have blurred. PostgreSQL has rich JSONB documents, and MongoDB has joins (`$lookup`) and multi-document transactions. Choose by access pattern, consistency needs and scale model, not by the label.
- *Addition:* A strong interview default is **start relational** (PostgreSQL) unless you have a concrete reason: massive write scale, a schema that is truly flexible, or a key-value access pattern.
- *Addition:* Other NoSQL families worth naming: **key-value** (Redis, DynamoDB), **document** (MongoDB), **wide-column** (Cassandra, HBase), **graph** (Neo4j, L49), **time-series** (L48), **search** (L46, L47).

**Key terms:** relational vs. non-relational · normalized vs. denormalized · foreign key · join · many-to-many · data locality · duplication / multi-record update

## 33. MySQL vs PostgreSQL - Who Wins?

[Watch L33](https://www.youtube.com/watch?v=x6-RN-_i5Xs) · 9:04

Both are single-leader, B-tree, ACID databases. The lecture's distinction is concurrency control: MySQL's pessimistic two-phase locking vs. PostgreSQL's optimistic SSI. The winner depends on write contention.

### Core concepts & architectural goals

- **Pick SQL for correctness**, not just for relational data: ACID isolation and strict write ordering.
- **A shared baseline:** B-tree indexes, single-leader replication, configurable isolation.
- **Choose concurrency control by contention profile.**

### Detailed technical breakdown

**Step 1: Why choose SQL at all, and the common baseline**

1. SQL is chosen not only for naturally relational data but whenever an app needs **strict correctness, ACID isolation and clear write ordering**.
2. Common baseline:
   - **B-tree indexes** on disk: fast point and range queries (L4).
   - **Single-leader replication:** one write order, no write conflicts (L18).
   - **ACID isolation** with configurable levels (L7 to L13).
3. To choose between engines, look at **how the storage engine implements concurrency control**.

**Step 2: MySQL (InnoDB) and pessimistic two-phase locking**

1. **2PL:** transactions take **shared locks** for reads and **exclusive locks** for writes. Many readers can share, and writers wait for every reader to release (L12).
2. Example: a `people` table and an "attractions" table linking Jordan to the people he's attracted to. Reading Jordan's row takes a shared lock: other readers proceed, writers wait.
3. **Broken:** it's **defensive**. It takes locks even when no conflict would happen. Multiple locks cause **deadlocks**, which must be detected, aborted and retried, and that hurts write throughput.

**Step 3: PostgreSQL and optimistic serializable snapshot isolation**

1. **SSI:** transactions run **lock-free** against a point-in-time snapshot. The database tracks read-write dependencies and **aborts** a transaction if a concurrent commit invalidated its premises (L13).
2. **Trade-off by workload:**
   - **Low contention, disjoint writes:** SSI gives high concurrency with no locking delays.
   - **One hot key:** for example a high-frequency counter, where every transaction does read-modify-write. **90%+ of transactions abort and retry**, over and over.
   - In that high-contention case, **MySQL's 2PL is more efficient**: it **queues** transactions instead of repeatedly aborting them.

```mermaid
flowchart TB
  Q{"Write contention on the same rows?"}
  Q -->|"Low: users edit their own data"| PG["PostgreSQL SSI<br/>no locks, few aborts<br/>max throughput"]
  Q -->|"High: hot counters, shared rows"| MY["MySQL 2PL<br/>transactions queue on locks<br/>no abort storms"]
```

The lecture's decision rule: optimistic wins when conflicts are rare, and pessimistic wins when they are common.

### Trade-offs, bottlenecks & solutions

| Aspect | MySQL (InnoDB, 2PL as presented) | PostgreSQL (SSI) |
| --- | --- | --- |
| Concurrency control | Pessimistic locking | Optimistic snapshot + dependency tracking |
| Readers vs. writers | Shared/exclusive locks; writers wait | Snapshot reads never block |
| Low-contention workload | Unneeded lock overhead | Best throughput |
| High-contention hot key | Transactions queue; efficient | Abort storms (90%+ retries) |
| Failure mode | Deadlocks, then abort and retry | Serialization failures, then retry |

### Beyond the lecture

- *Addition:* Precision note: both engines use **MVCC snapshots** for normal reads. The 2PL vs. SSI difference mainly applies at the **SERIALIZABLE** level. InnoDB's default is REPEATABLE READ (MVCC plus next-key locks for writes), and PostgreSQL's default is READ COMMITTED.
- *Addition:* Other real differentiators interviewers accept: Postgres has richer types (JSONB, arrays), extensions (PostGIS, pgvector) and stricter SQL. MySQL has very mature replication tooling, InnoDB's clustered primary key, and a huge operational ecosystem.
- *Addition:* For a hot counter, use an atomic `UPDATE ... SET n = n + 1`, sharded counters, or Redis `INCR` (L54) instead of read-modify-write transactions in either database.

**Key terms:** two-phase locking · serializable snapshot isolation · optimistic vs. pessimistic concurrency control · deadlock · serialization failure · contention · B-tree · single-leader

## 34. What's VoltDb and Why Do We Care About It?

[Watch L34](https://www.youtube.com/watch?v=K-UXF8Y72X8) · 8:14

VoltDB is the real-world form of L11's serial execution. It is a NewSQL database that keeps full ACID by running transactions on one thread per partition, with data in RAM and logic in stored procedures.

### Core concepts & architectural goals

- **NewSQL:** relational ACID guarantees with modern, in-memory architecture.
- **Remove concurrency control as the bottleneck:** no 2PL locks, no SSI aborts.
- **Keep the single thread saturated:** no disk waits, no network waits.
- **Scale by partitioning**, knowing cross-partition work is the weak point.

### Detailed technical breakdown

**Step 1: Concurrency control is the bottleneck, so run serially**

1. Traditional SQL engines isolate transactions with heavy pessimistic locking (2PL) or optimistic rollbacks (SSI). Within one node, **concurrency control is the primary performance bottleneck**.
2. **Actual serial execution:** modern CPUs let you queue **every** read and write through **one core**, sequentially. Multi-threading, locking overhead and race conditions disappear.
3. Example: **VoltDB**, a NewSQL database that keeps relational ACID guarantees while processing everything on a single thread (per partition).
4. **Broken:** one slow disk access or network delay stalls the **entire queue**.

**Step 2: Put the data in RAM**

1. Spinning-disk seek latency would bottleneck the single thread.
2. Keep the primary data **entirely in RAM**: O(1) hash map lookups, or O(log N) tree-set lookups for range queries, with no seek delays.
3. Example: the slow mechanical disk platter vs. fast in-memory lookups.
4. **Downsides:**
   - RAM is **expensive** and **limited** per node, so datasets must be **sharded** across more nodes.
   - RAM is **volatile**, so durability needs an **optional WAL** on disk, which puts some disk I/O back.

**Step 3: Stored procedures to cut network time**

1. Sending raw, multi-step SQL scripts over the network for every operation wastes bandwidth and stalls the single thread while waiting for payloads.
2. **Stored procedures:** precompile the transaction logic on the server, so clients send **minimal parameters**.
3. Example: full SQL text for a multi-step inventory script vs. **two 32-bit numbers** (product ID, quantity) to invoke a preloaded procedure.
4. **Downside:** developer friction. Stored procedures are hard to version-control, test and deploy across replicas.

```mermaid
flowchart LR
  C[Clients] -->|"proc(product_id, qty)"| R[Router]
  R --> P1["Partition 1<br/>single thread + RAM"]
  R --> P2["Partition 2<br/>single thread + RAM"]
  R --> P3["Partition 3<br/>single thread + RAM"]
  P1 & P2 & P3 --> W[(Optional WAL / snapshots)]
  X["Cross-partition txn"] -.->|needs 2PC: slow path| P1 & P3
```

Single-partition transactions run at memory speed. Cross-partition ones fall back to coordination.

### Trade-offs, bottlenecks & solutions

| Design decision | Benefit | Cost |
| --- | --- | --- |
| Serial execution per partition | No locks, no races, simple ACID | Throughput limited per core; one slow txn blocks a partition |
| In-memory data | No seeks; O(1) / O(log N) lookups | Expensive RAM; more partitions needed |
| Optional WAL | Durability for RAM data | Disk I/O back in the path |
| Stored procedures | Tiny network payloads | Version control, testing, deployment friction |
| More partitions | Capacity | Cross-partition transactions need slow 2PC |

### Beyond the lecture

- *Addition:* VoltDB descends from the **H-Store** research project (Stonebraker et al.). Its key insight was that most OLTP time in classic databases goes to locking, latching, buffer management and logging rather than useful work.
- *Addition:* Good fit: telecom billing, ad-tech bidding, fraud scoring, gaming leaderboards, which are short, high-rate, partitionable transactions. Poor fit: ad-hoc analytics or long interactive transactions.
- *Addition:* Design tip for any partitioned database: choose the partition key so that almost every transaction touches **one** partition (e.g. customer ID for an order system).

**Key terms:** NewSQL · VoltDB · actual serial execution · in-memory database · WAL · stored procedures · partitioning penalty · developer friction

## 35. Is Google Spanner the BEST Database?

[Watch L35](https://www.youtube.com/watch?v=YIaYoxqpE7E) · 12:49

Spanner gives lock-free, causally consistent reads across partitions by ordering transactions with real physical time. TrueTime bounds clock error, commit-wait waits that error out, and atomic clocks plus GPS keep the wait tiny.

### Core concepts & architectural goals

- **Globally distributed SQL with ACID** across partitions and regions.
- **Causally consistent cross-partition reads** without predicate locks.
- **Use physical time safely** despite clock skew.
- **Keep commit latency low** by shrinking clock uncertainty.

### Detailed technical breakdown

**Step 1: Reads across partitions must respect causality**

1. A partitioned database splits data across nodes. A read spanning partitions must see a **causally consistent snapshot**: if write B depends on write A, anyone who sees B must also see A.
2. Example: comment **B1 ("go next")** on partition B replies to comment **A1 ("Celtics suck")** on partition A. Seeing the reply without its parent breaks causal consistency.
3. **Naive snapshot fails:** each partition numbers its own transactions independently (e.g. **tx 101** on A, **tx 25** on B), so the numbers don't line up across partitions. Coordinating **global** transaction IDs on every write would severely bottleneck throughput.

**Step 2: The traditional fix, predicate locks, is too slow**

1. In a traditional SQL database, use **2PL with predicate locks**: the reader takes **shared predicate locks** on the relevant ranges on **all** target partitions before reading, so writers can't insert or modify matching rows mid-read.
2. Example: transaction 1 locks comment ranges on A and B. Transaction 2's insert **waits** until transaction 1 finishes.
3. **Broken:** predicate locks across global distributed tables are **extremely slow**, and they **block all writes** during long analytical reads.

**Step 3: Spanner uses TrueTime timestamps plus commit wait**

1. **Idea:** take **lock-free** snapshot reads at a **physical wall-clock timestamp**, instead of locks or per-partition transaction IDs.
2. **Clock-skew problem:** server clocks drift. **TrueTime** doesn't return one time. It returns an **interval \[earliest, latest\]** with a known maximum error **Δ**.
3. **Commit wait:** before committing a write at timestamp T, Spanner **waits out Δ**. After that, any write that **causally follows** is guaranteed a **strictly larger** timestamp. Reading "as of timestamp T" on every partition is then a consistent snapshot, with **no locks**.
4. **Keep Δ tiny:** Google installs **atomic clocks and GPS receivers** in every Spanner data center, shrinking uncertainty to a small fraction of a millisecond (per the lecture), so commit waits are short.

```mermaid
sequenceDiagram
  participant W1 as Write A ("Celtics suck")
  participant TT as TrueTime
  participant W2 as Write B ("go next", depends on A)
  W1->>TT: now() = [t-Δ, t+Δ]
  W1->>W1: assign ts = t+Δ, commit-wait until now() > ts
  W1-->>W2: A visible
  W2->>TT: now(): guaranteed > A's ts
  W2->>W2: ts_B > ts_A
  Note over W1,W2: A snapshot read at any timestamp sees B only if it also sees A, with no locks
```

Waiting out the uncertainty turns a fuzzy clock into a safe ordering of causally related writes.

### Trade-offs, bottlenecks & solutions

| Approach | Consistent cross-partition reads? | Cost |
| --- | --- | --- |
| Per-partition transaction IDs | No: IDs don't align | Cheap |
| Global transaction ID service | Yes | Every write hits one coordinator, a bottleneck |
| Predicate locks (2PL) | Yes | Slow; blocks all writes during reads |
| TrueTime + commit wait | Yes, lock-free | Special hardware; each commit waits about Δ |
| Atomic clocks + GPS | Shrinks Δ | Cost, hardware, Google Cloud lock-in |

### Beyond the lecture

- *Addition:* Spanner also runs **Paxos per data split** for replication and **2PC across splits** for multi-split transactions. TrueTime orders them, consensus makes them durable, and 2PC makes them atomic.
- *Addition:* Open-source cousins without atomic clocks: **CockroachDB** and **YugabyteDB** use hybrid logical clocks with an uncertainty window. They occasionally restart reads instead of waiting.
- *Addition:* Interview framing: Spanner is the answer when you need **strong consistency, SQL and global scale**, such as financial ledgers or inventory across regions, and you can accept higher write latency (cross-region consensus) and cost.

**Key terms:** causal consistency · cross-partition snapshot · predicate locking · Google Spanner · TrueTime · uncertainty interval (Δ) · commit wait · atomic clocks + GPS

## 36. MongoDB vs. Apache Cassandra - Who Wins?

[Watch L36](https://www.youtube.com/watch?v=6bxin9cZL_w) · 10:38

MongoDB is a document database built like a relational engine: B-trees, single leader, ACID transactions. Cassandra is a leaderless, LSM-based wide-column store built for massive write throughput on single-partition queries.

### Core concepts & architectural goals

- **Compare two NoSQL families** at the level of their internals, not marketing.
- **MongoDB:** schema flexibility plus relational-style guarantees.
- **Cassandra:** maximum write throughput and availability, with strict access-pattern rules.

### Detailed technical breakdown

**Step 1: MongoDB, documents on a relational-style engine**

1. Designers often contrast MongoDB and Cassandra as NoSQL options. MongoDB escapes rigid relational schemas with a **document model**: deeply nested **JSON (BSON)** structures.
2. **Under the hood** it behaves much like a relational engine:
   - **B-tree indexes.**
   - **Multi-document ACID transactions.**
   - **Sharded single-leader replication** for scaling writes.
3. Example: a `person` stored as a flexible JSON document with `_id`, `name` and links to other users.
4. **Broken:** it stays bound by single-leader write limits and needs **2PC** for distributed (cross-shard) writes. When write volume is extreme and global multi-region write availability is paramount, that architecture becomes the bottleneck.

**Step 2: Cassandra, wide columns with one partition per query**

1. **Wide-column data model:** each row has a **partition (clustering) key** and an optional **sort key**.
2. Rows are placed on a **hash ring** by the hash of the partition key (L27). Cluster membership and the partition map spread via a **gossip protocol**. Within a partition, rows are **sorted by the sort key**.
3. Example: a **Facebook Messenger** chat app.
   - Partition key = `chat_id`, so all messages of a conversation live on one partition (node).
   - Sort key = `timestamp`, so messages are stored chronologically.
4. **Opinionated rule:** reads and writes should target **a single partition**. There are no multi-partition transactions and no 2PC.

**Step 3: Leaderless quorums and last-write-wins**

1. Single-leader designs bottleneck writes and have failover risk.
2. Cassandra is **leaderless with quorums** (L22, L23). Stale replicas are fixed by **read repair** and **Merkle-tree anti-entropy**.
3. **Conflict resolution is last-write-wins (LWW)** on timestamps. With **clock drift** and network lag, a write with a slightly earlier timestamp is **silently overwritten and lost**.
4. Contrast: **Riak** (also leaderless) offers **CRDTs** to avoid clobbering.

**Step 4: LSM trees for fast ingest**

1. Disk-resident B-trees write directly to disk, which bottlenecks high-volume ingest.
2. Cassandra uses an **LSM tree + SSTables** per node (L5): writes go to an in-memory **memtable**, which is flushed sequentially to immutable SSTables.
3. It provides **row-level atomicity** for single-row updates and **no full multi-row ACID transactions**.

```mermaid
flowchart TB
  subgraph Mongo["MongoDB"]
    M1["JSON documents"] --> M2["B-tree indexes"]
    M2 --> M3["Single leader per shard"]
    M3 --> M4["ACID transactions; 2PC across shards"]
  end
  subgraph Cass["Cassandra"]
    C1["Wide rows: partition key + sort key"] --> C2["Hash ring + gossip"]
    C2 --> C3["Leaderless quorums, LWW"]
    C3 --> C4["LSM tree: memtable + SSTables"]
  end
```

Read each stack top to bottom: data model, placement, replication, storage engine.

### Trade-offs, bottlenecks & solutions

| Dimension | MongoDB | Cassandra |
| --- | --- | --- |
| Data model | Nested JSON documents | Wide rows (partition key + sort key) |
| Storage engine | B-tree | LSM tree / SSTables |
| Replication | Single leader per shard | Leaderless, quorums |
| Conflicts | None (single leader) | Last-write-wins; silent loss under clock drift |
| Transactions | Multi-document ACID; 2PC across shards | Single-row atomicity only |
| Sweet spot | Flexible documents with consistency | Write-heavy, single-partition access (chats, time series, feeds) |

### Beyond the lecture

- *Addition:* With Cassandra, **design tables per query** ("query-first modelling"). Duplicating data into several tables, one per access pattern, is normal and expected.
- *Addition:* Watch for **unbounded partitions**. A busy chat stored under one `chat_id` grows forever, so add a time bucket to the partition key, e.g. `(chat_id, month)`.
- *Addition:* Discord famously started on MongoDB, moved messages to Cassandra and later to ScyllaDB (a Cassandra-compatible C++ engine). It is a classic case study of exactly this trade-off.

**Key terms:** document model (BSON) · wide-column model · partition key / sort key · hash ring · gossip protocol · leaderless quorums · last-write-wins · read repair / anti-entropy · LSM tree / SSTables

## 37. WTF is Hadoop?

[Watch L37](https://www.youtube.com/watch?v=ix88Zj0asjs) · 12:09

HDFS stores petabytes on cheap machines. A NameNode keeps metadata in memory, DataNodes hold the blocks, writes flow through a rack-aware replication pipeline, and a ZooKeeper-backed standby removes the NameNode as a single point of failure.

### Core concepts & architectural goals

- **Petabyte-scale unstructured storage** on **commodity hardware** (inexpensive servers, no special hardware).
- **Separate metadata from data:** light, fast metadata routing, and heavy data streamed directly.
- **Fault tolerance via replication**, placed with rack awareness.
- **Highly available metadata.**

### Detailed technical breakdown

**Step 1: HDFS NameNode plus DataNodes**

1. Goal: store and process petabytes of unstructured data on cheap servers in data centers.
2. **HDFS** splits responsibilities:
   - **NameNode:** an **in-memory** metadata store holding the directory tree, block locations, replica mappings and version numbers. It is backed by an append-only **WAL on disk**.
   - **DataNodes:** commodity machines storing the actual **file blocks** on disk.
3. **Read flow:** the client asks the NameNode where the file is. The NameNode applies **rack awareness** and returns the closest replica. The client reads blocks **directly from that DataNode** and **caches the location** for later reads.
4. **Broken:** if the client wrote every replica itself, parallel writes to distant nodes would saturate its link and the network switches.

**Step 2: Rack-aware placement and the replication pipeline**

1. The NameNode picks a **primary DataNode near the client** and secondary DataNodes **across racks**. Example: **two replicas in one data center, one in another**, balancing fault tolerance against network speed.
2. **Replication pipeline:** the client writes a block **once** to the primary. The primary streams it to the secondary, which streams it to the third. **Acknowledgments flow back up the chain.**
3. **Broken:** if a DataNode or link fails mid-pipeline, the write doesn't acknowledge across all replicas, and nodes are left with **inconsistent file versions**. HDFS is therefore **eventually consistent** under network failures, not strictly strongly consistent.

**Step 3: NameNode high availability via ZooKeeper**

1. A **single NameNode** is a single point of failure. If it crashes, metadata is lost and all reads and writes stall.
2. **HA NameNode:** run an **active** NameNode and a **standby**.
   - The active streams its WAL to **ZooKeeper**, a consensus-backed linearizable log (L31).
   - The standby performs **state machine replication**: it continuously replays the WAL into memory.
   - When ZooKeeper detects that the active has failed, it **promotes the standby** seamlessly.

```mermaid
flowchart LR
  Cl[Client] -->|1. where is file?| NN["Active NameNode<br/>metadata in RAM + WAL"]
  NN -->|WAL stream| ZK[(ZooKeeper)]
  ZK -->|replay| SB["Standby NameNode"]
  NN -->|2. nearest replicas| Cl
  Cl -->|3. write block once| D1["DataNode 1<br/>rack A"]
  D1 -->|pipeline| D2["DataNode 2<br/>rack A"]
  D2 -->|pipeline| D3["DataNode 3<br/>other DC/rack"]
  D3 -.ack.-> D2 -.ack.-> D1 -.ack.-> Cl
```

Metadata goes through the NameNode once. Data streams node to node, and the client sends each block only once.

### Trade-offs, bottlenecks & solutions

| Problem | Fix | Cost |
| --- | --- | --- |
| Huge data on cheap hardware | NameNode/DataNode split | NameNode RAM limits the file count |
| Client writing every replica | Pipelined replication | Write latency = whole chain |
| Rack or DC failure | Rack-aware placement (2 local + 1 remote) | Cross-rack bandwidth |
| Mid-pipeline failure | Recovery; eventual consistency | Temporary version mismatches |
| NameNode single point of failure | Active + standby via ZooKeeper (state machine replication) | ZooKeeper to operate |

### Beyond the lecture

- *Addition:* HDFS defaults are **128 MB blocks** and a **replication factor of 3**. Huge blocks keep NameNode metadata small and favour long sequential reads. That's also why HDFS handles millions of tiny files badly (the "small files problem").
- *Addition:* HDFS is **write-once / append-only**: no in-place edits. That's exactly the gap HBase fills in L38.
- *Addition:* In the cloud era, **object stores (S3, L56)** have largely replaced HDFS for storage, with compute (Spark) separated from it.

**Key terms:** HDFS · NameNode · DataNode · commodity hardware · rack awareness · replication pipeline · HA NameNode · state machine replication · ZooKeeper

## 38. What's HBase and how does it compare to Cassandra?

[Watch L38](https://www.youtube.com/watch?v=ouxCE6ViVpw) · 13:45

HBase turns HDFS's immutable files into a mutable database by buffering writes in an LSM tree. It adds columnar storage and range partitioning for analytics and batch jobs, where Cassandra optimises for leaderless writes.

### Core concepts & architectural goals

- **Fine-grained, real-time updates** on top of immutable HDFS storage.
- **Analytics-friendly layout:** columnar storage and range locality.
- **Tight Hadoop integration** for batch pipelines (L39 to L41).
- **Know when to pick HBase over Cassandra.**

### Detailed technical breakdown

**Step 1: HDFS files can't be edited cheaply, so add an LSM layer**

1. HDFS stores petabyte-scale files well, but it doesn't support **ad-hoc, fine-grained row edits**. Editing one record means **rewriting the entire multi-megabyte file**, which costs network bandwidth, disk I/O and replication-pipeline overhead.
2. Example: changing **Elon's attractiveness score from 10 to 5** in an HDFS file.
3. **Fix: HBase**, a wide-column NoSQL database built **on top of Hadoop**. It uses an **LSM-tree** architecture (in-memory memtables flushed to SSTables) so individual keys can be written and updated quickly while HDFS files stay immutable.

**Step 2: Architecture, columnar layout and range partitioning**

1. **Master node:** keeps metadata in memory and uses **ZooKeeper** for high-availability failover.
2. **RegionNodes (RegionServers):** each owns a key range (region), takes writes into its in-memory LSM tree, and when the tree is large, **flushes sorted SSTables to HDFS DataNodes**. HDFS then handles replication through its pipeline.
3. **Broken (row layout for analytics):** storing full rows together makes analytic queries scan unneeded fields, wasting I/O and bandwidth.
4. **Fix:** **column-oriented storage** (Parquet-style, with dictionary/RLE compression and min/max/avg metadata, L14) plus **range-based partitioning** (L25).
5. Example: "average attractiveness" reads only that column file. Range partitioning keeps logically adjacent keys, such as **contiguous time ranges**, on the same node, which minimises network transfer during batch jobs.

**Step 3: HBase vs. Cassandra**

1. **Cassandra:** leaderless with quorums, **hash-ring** partitioning, local indexes. It is optimised for ultra-fast **single-partition writes** and queries (e.g. one chat). It has **no native HDFS integration** and **no multi-row consistency guarantees**.
2. **HBase:** a structured database **over HDFS**. It gives up some raw client write speed and leaderless availability in exchange for **columnar analytics**, **range-query locality** and seamless **Hadoop batch** integration.

```mermaid
flowchart LR
  Cl[Client] --> M["HMaster<br/>metadata + ZooKeeper HA"]
  Cl -->|row writes| RS1["RegionServer<br/>keys A-M<br/>memtable (LSM)"]
  Cl -->|row writes| RS2["RegionServer<br/>keys N-Z<br/>memtable (LSM)"]
  RS1 -->|flush sorted files| H[(HDFS DataNodes<br/>replicated blocks)]
  RS2 -->|flush sorted files| H
  H --> B["Batch jobs<br/>MapReduce / Spark"]
```

HBase owns the mutable, sorted view. HDFS owns durability and replication underneath.

### Trade-offs, bottlenecks & solutions

| Problem | HBase's fix | Cost |
| --- | --- | --- |
| HDFS files are immutable | LSM tree buffers updates, flushes new files | Compaction work |
| Analytics scan whole rows | Column-oriented files | Slower single-row reads |
| Batch jobs move data across the network | Range partitioning keeps adjacent keys together | Hot spots on sequential keys (e.g. timestamps) |
| Master single point of failure | ZooKeeper-backed failover | ZooKeeper to operate |

| Choose... | When |
| --- | --- |
| HBase | Data lives in Hadoop; you need range scans and analytics; strong single-row consistency |
| Cassandra | Maximum write availability; multi-DC; single-partition access patterns |

### Beyond the lecture

- *Addition:* HBase is modelled on Google's **Bigtable**, which also uses an SSTable/LSM design. HBase and Bigtable store data in **column families**: groups of columns stored together, a hybrid between row and pure column layout.
- *Addition:* Hot spots from sequential row keys (timestamps) are a classic HBase problem. Fix them with **salted or hashed key prefixes** or reversed timestamps, at the cost of range-scan locality.
- *Addition:* HBase gives **strongly consistent single-row operations**, since one RegionServer owns each region. That's a real contrast with Cassandra's tunable, LWW-based consistency.

**Key terms:** HBase · HMaster + ZooKeeper · RegionServer / region · LSM tree / SSTables · column-oriented storage · column families (addition) · range partitioning · Bigtable (addition)

## 39. WTF is MapReduce?? \[Batch Processing\]

[Watch L39](https://www.youtube.com/watch?v=lHp7M078nHo) · 9:19

MapReduce runs your map and reduce functions where the data already lives, sorts keys during the shuffle so reducers use almost no memory, and restarts failed tasks individually. Writing every stage to disk makes it robust but slow.

### Core concepts & architectural goals

- **Batch-process petabytes of unstructured data** that doesn't fit SQL schemas.
- **Tolerate frequent node failures** on commodity, shared hardware.
- **Data locality:** move compute to the data, not data to the compute.
- **Bounded memory** in reducers, however many keys there are.

### Detailed technical breakdown

**Step 1: Batch-processing unstructured data on flaky hardware**

1. Running analytics over petabytes of **unstructured logs** in HDFS with a traditional SQL database is impossible because of rigid schemas.
2. In the early 2000s, shared commodity machines were frequently **preempted** or crashed. **Restarting a multi-hour job from scratch** whenever one server failed was unacceptable.
3. **MapReduce:** developers write two functions:
   - **Mapper:** parses raw input into **key-value pairs**.
   - **Reducer:** combines all values for a key into a result.
4. The framework runs mappers **on the DataNodes that hold the file blocks** (data locality) and **restarts failed tasks independently** without aborting the job.
5. Example: from web logs, the mapper emits `(user_id, message_length)`, and the reducer computes the **average message length per user**.

**Step 2: The pipeline and why keys are sorted**

1. Pipeline: read raw data from HDFS, run **mappers**, **sort on the mapper side**, **shuffle** (hash-partition keys across the network to reducers), **merge on the reducer side**, run **reducers**, and write the output to HDFS.
2. **Broken (unsorted input):** if keys arrive in arbitrary order, a reducer must keep **every key's running accumulator in memory** until the stream ends. With millions of keys at petabyte scale, that exhausts RAM and crashes.
3. **Fix:** sort keys **before and during the shuffle**. Keys arrive grouped (all A, then all B), so the reducer finishes A and **writes it to disk the moment B appears**, freeing memory.
4. Example: key A's values 6, 8 and 10 accumulate to **24**. When key B shows up, 24 is flushed and the memory is released.

**Step 3: Chaining jobs, and the cost**

1. Complex multi-stage transformations don't fit in one map and reduce.
2. **Job chaining:** each job's output files in **HDFS** become the next job's input.
3. **Cost:**
   - **Intermediate state is materialised to disk** between every job.
   - **Sorting is forced** at every stage.
   - Together these create heavy I/O and make multi-stage pipelines **slow**, which motivates **Spark** (L41).

```mermaid
flowchart LR
  H1[(HDFS blocks)] --> M1[Map on DataNode 1] & M2[Map on DataNode 2]
  M1 --> S1[Sort locally]
  M2 --> S2[Sort locally]
  S1 & S2 -->|shuffle: hash key to reducer| R1["Reducer 1<br/>merge sorted runs"]
  S1 & S2 -->|shuffle| R2["Reducer 2<br/>merge sorted runs"]
  R1 & R2 --> H2[(HDFS output)]
  H2 -->|next chained job reads from disk| J2[Job 2...]
```

Sorted input lets each reducer finish one key at a time. Every hop between jobs goes through disk.

### Trade-offs, bottlenecks & solutions

| Problem | MapReduce's fix | Cost |
| --- | --- | --- |
| Schema-less data | Arbitrary mapper code | You write code, not queries |
| Node failures mid-job | Independent task restart from materialised inputs | Disk writes everywhere |
| Network transfer of data | Run mappers where the blocks are | Scheduling constraints |
| Reducer memory blow-up | Sort and shuffle so keys arrive grouped | O(N log N) sort per stage |
| Multi-stage pipelines | Job chaining via HDFS | Slow: disk between every stage, idle waits (L41) |

### Beyond the lecture

- *Addition:* A **combiner** (a mini-reduce on the mapper side, e.g. local sums) cuts shuffle traffic dramatically for associative operations.
- *Addition:* **Data skew:** one hot key sends huge data to one reducer, which becomes the straggler. Fixes include salting the key and **speculative execution** (re-running slow tasks elsewhere).
- *Addition:* MapReduce itself is rarely written by hand today. Spark, Flink and SQL-on-lake engines (Hive, Trino, BigQuery) replaced it, but its shuffle-and-sort model underlies all of them.

**Key terms:** MapReduce · mapper · reducer · data locality · shuffle & sort · intermediate materialisation · job chaining · combiner (addition) · data skew (addition)

## 40. The *Right* Way to do Batch Job Data Joins

[Watch L40](https://www.youtube.com/watch?v=gqxbQTVgdkI) · 11:02

Sort-merge join works for any data size but pays for sorting and a full shuffle. If one side fits in memory, broadcast it. If both sides share a partitioning, join partition by partition with no global shuffle.

### Core concepts & architectural goals

- **Join huge datasets on a shared key** in batch pipelines.
- **Minimise network shuffling and sorting**, which dominate job time.
- **Choose the join algorithm by data size and existing partitioning.**
- **Design ingestion** so joins become local.

### Detailed technical breakdown

**Step 1: Sort-merge join (the universal default)**

1. Batch pipelines (e.g. Hadoop) often join distinct datasets on a shared key. Moving or sorting massive data wastes time and compute.
2. How it works:
   - Each node **sorts its local data by the join key**.
   - A **shuffle** **hash-partitions** keys across nodes, so matching keys from **both** datasets land on the same machine.
   - Both inputs are sorted, so an **O(N) two-pointer (or heap) merge** pairs records on disk with little memory.
3. Example: join **user demographics** (`name → demographic`) with **browsing history** (`name → websites visited`) on `name`.
4. **Broken:** sorting costs **O(N log N)**, and re-partitioning pushes huge datasets through network switches, a heavy latency bottleneck.

**Step 2: Broadcast hash join (one side is small)**

1. Sort-merge forces **both** datasets through sorting and a full shuffle **even when one side is tiny**.
2. **Broadcast hash join:**
   - If one dataset **fits in RAM**, **broadcast** it to every node holding a shard of the large dataset.
   - Each node loads the small dataset into an **in-memory hash map**.
   - Each node does a **linear scan** of its local big shard with **O(1) lookups**.
   - There is **no sort** and **no shuffle** of the big data.
3. Example: a tiny mapping table (`B → 21`, `Z → 30`) is broadcast to nodes holding **multi-terabyte log files**. They iterate the logs row by row without modifying or sorting them.
4. **Broken:** it assumes one dataset fits in **every** worker's RAM, which fails when joining two massive datasets.

**Step 3: Partitioned hash join (both large, same partitioning)**

1. If **both** datasets are **already partitioned by the same key and hash scheme**, route **only partition i of the smaller dataset** to the node holding **partition i of the larger one**.
2. Each node loads just its chunk into a hash map and does a local linear-scan join.
3. Example: small shard 1 goes **only** to big shard 1's node, and small shard 2 only to big shard 2's.

```mermaid
flowchart TB
  Q{"Is one side small enough<br/>for every worker's RAM?"}
  Q -->|yes| BH["Broadcast hash join<br/>ship small side everywhere<br/>scan big side once"]
  Q -->|no| P{"Both sides already partitioned<br/>by the join key, same scheme?"}
  P -->|yes| PH["Partitioned hash join<br/>partition i joins partition i<br/>no global shuffle"]
  P -->|no| SM["Sort-merge join<br/>sort + shuffle both sides<br/>O(N log N), works for anything"]
```

Work top to bottom. Sort-merge is the fallback, not the first choice.

### Trade-offs, bottlenecks & solutions

| Join | Requirement | Network | CPU | Limitation |
| --- | --- | --- | --- | --- |
| Sort-merge | None | Full shuffle of both sides | O(N log N) sort | Slowest; handles any size |
| Broadcast hash | Small side fits in RAM on every node | Small side copied to all nodes | O(N) scan | Fails if neither side is small |
| Partitioned hash | Both co-partitioned on the join key | Only matching partitions move | O(N) per partition | Needs partitioning planned at ingestion |

### Beyond the lecture

- *Addition:* Spark picks a broadcast join automatically when a table is under `spark.sql.autoBroadcastJoinThreshold` (10 MB by default). You can also force it with a broadcast hint.
- *Addition:* **Bucketing** (Hive/Spark) is how you pre-partition datasets at write time so later joins become partitioned hash joins. This is the lecture's "pre-partition shared keys" advice in practice.
- *Addition:* Skewed join keys (one celebrity user) still create a straggler partition. Use salting or skew-join optimisation (Spark AQE).

**Key terms:** sort-merge join · shuffle · broadcast hash join · partitioned hash join · co-partitioning · data locality · linear scan · bucketing (addition)

## 41. You Should Be Using Spark, Not MapReduce

[Watch L41](https://www.youtube.com/watch?v=ZYTZ4JwRZqE) · 11:04

Spark keeps intermediate data in memory and runs arbitrary DAGs of operators, removing MapReduce's forced sorts and disk writes between stages. It recovers from failure by recomputing narrow dependencies from lineage and checkpointing after wide ones.

### Core concepts & architectural goals

- **Fix MapReduce's three flaws:** idle waiting, forced sorting, disk materialisation.
- **In-memory pipelines** expressed as DAGs.
- **Fault tolerance without writing everything to disk.**

### Detailed technical breakdown

**Step 1: MapReduce's three flaws**

1. **Idling in chained jobs:** each MapReduce job must fully finish before the next starts, so fast nodes **sit idle** waiting for the slowest task of the previous job.
2. **Rigid sorting:** the fixed sequence of map, sort, shuffle and reduce forces an **O(N log N) sort at every stage**, even when the task doesn't need sorted data.
3. **Excessive disk materialisation:** every job reads from and writes to **HDFS**, so multi-job pipelines pay huge, unnecessary I/O.
4. Example: three chained jobs writing intermediate output to disk between stages while downstream servers sit around "lollygagging".

**Step 2: Spark DAGs and in-memory RDDs**

1. Spark models a pipeline as a **directed acyclic graph (DAG)** of **arbitrary functional operators**, not just mappers and reducers.
2. Intermediate data lives **in memory** as **resilient distributed datasets (RDDs)**. There is no disk write between steps, and operators run **as soon as upstream data is available**.
3. Example: an execution graph mixing map, shuffle and custom reduce operators, with intermediate results held in worker RAM.
4. **New problem:** RAM is volatile. How do you recover a crashed node's data **without re-running the whole DAG**?

**Step 3: Fault tolerance with narrow vs. wide dependencies**

1. Spark tracks each dataset's **lineage** (how it was computed) and classifies each step:
   - **Narrow dependency:** each output partition depends on **one** local input partition (`map`, `filter`). If a node dies, recompute **only the lost partitions** from lineage, **parallelised across surviving nodes**.
   - **Wide dependency:** an output partition needs data **shuffled from many** input partitions (`groupByKey`, joins). Recomputing is expensive, so Spark **checkpoints** the intermediate state to disk **right after** these steps.
2. Example:
   - Computing message lengths (`A → 3`, `B → 4`) is narrow and cheap to recompute in parallel.
   - Grouping keys across the cluster is wide, so it is checkpointed. A later failure restarts from the local disk checkpoint, not from scratch.

```mermaid
flowchart LR
  In[(Input on HDFS/S3)] --> M["map: message length<br/>(narrow)"]
  M --> F["filter<br/>(narrow)"]
  F --> G["groupByKey<br/>(wide: shuffle)"]
  G --> CK[(checkpoint to disk)]
  CK --> A["aggregate<br/>(narrow)"]
  A --> Out[(Output)]
  X["node crash"] -.recompute lost partitions from lineage.-> M
```

Narrow steps are rebuilt from lineage. Wide steps are protected by a checkpoint, so recovery never goes back further than the last shuffle.

### Trade-offs, bottlenecks & solutions

| MapReduce problem | Spark's answer | Spark's cost |
| --- | --- | --- |
| Idle nodes between chained jobs | One DAG; operators start when inputs are ready | More complex scheduler |
| Forced sort every stage | Arbitrary operators; sort only when needed | (none) |
| Disk between every stage | In-memory RDDs | Needs much more RAM; spills to disk when short |
| Recovery | Lineage recompute (narrow) + checkpoints (wide) | Checkpoint I/O after shuffles |

### Beyond the lecture

- *Addition:* Spark is **lazy**: transformations build the DAG, and an **action** (`count`, `write`) triggers execution. The **Catalyst** optimizer with DataFrames/SQL usually beats hand-written RDD code.
- *Addition:* Shuffle boundaries split the DAG into **stages**, and each partition in a stage is a **task**. Too few partitions limits parallelism, while too many adds overhead (a few hundred MB per partition is a common target).
- *Addition:* In practice, Spark checkpoints shuffle output to local disk automatically (shuffle files), and explicit `checkpoint()` is used to cut very long lineages.

**Key terms:** Apache Spark · RDD · DAG · lineage · narrow dependency · wide dependency (shuffle) · checkpointing · stage / task (addition)

## 42. What's Stream Processing + When Do We Use It?

[Watch L42](https://www.youtube.com/watch?v=7PjPhgCoT9c) · 13:23

Stream processing reacts to events as they happen. A broker decouples producers from consumers, time windows make endless streams aggregatable, CDC or event sourcing keeps derived stores in sync, and at-least-once delivery plus idempotent consumers gives effectively exactly-once results.

### Core concepts & architectural goals

- **Real-time reaction** instead of write-then-poll.
- **Decouple producers and consumers** and cut connection overhead.
- **Aggregate unbounded data** over time windows.
- **Keep derived systems** (search indexes, caches) in sync without 2PC.
- **Correct processing under failures** without slow distributed transactions.

### Detailed technical breakdown

**Step 1: Direct connections don't scale, so add a broker**

1. Classic apps pass state asynchronously by writing to a database and polling it later. Many apps need to react **as events happen**.
2. Initial approach: **direct connections** (e.g. raw TCP sockets) between producers and consumers.
3. **Broken:** with many producers and many consumers, connections grow as **O(N²)**, loading application nodes with networking work instead of real processing.
4. **Fix: a message broker** in the middle. Everyone connects only to it, giving **O(N)** connections, and the broker manages delivery.
5. Picture the broker as a black-box pipeline that takes producer streams in and routes them to downstream consumers.

**Step 2: Windowing an endless stream**

1. Streams never end, so global aggregations need **time windows**, implemented on the consumer:
   - **Tumbling windows:** fixed-size, non-overlapping buckets (e.g. **1 minute**) kept in an in-memory hash map.
   - **Hopping windows:** overlapping windows (e.g. **5-minute** windows starting **every minute**). To avoid storing each event several times, build each hopping window by **combining five adjacent 1-minute tumbling buckets**.
   - **Sliding windows:** a continuous trailing window ("the last 5 minutes"). Use an in-memory **linked list or queue**: new events append at the back, and a background thread evicts events older than the boundary from the front.
2. Example: sensor or server metrics aggregated into 1-minute tumbling or 5-minute hopping windows.

**Step 3: Keeping derived data in sync: CDC vs. event sourcing**

1. Derived systems (e.g. a **search index**) must stay synced with the primary database. **Polling** it is slow, loads the database, and can miss rapid updates.
2. **Change data capture (CDC):** database writes automatically emit change events to the broker, which streams them to derived systems, avoiding **2PC** between the database and the derived store.
3. **Broken (long term):** CDC streams are tied to one database **vendor's internal log format and schema**. If the company swaps database engines **20 years later**, those logs can't be replayed into the new system.
4. **Event sourcing:** write **database-agnostic domain events** to the broker **first**, and let consumers apply them to whatever store they use.
5. Example: e-commerce events like "user clicked cart" or "user changed item quantity", recorded as domain events rather than SQL statements.

**Step 4: Exactly-once via at-least-once plus idempotency**

1. Network drops and crashes cause **duplicate delivery**, which leads to double counting and corrupted state.
2. **At-least-once** baseline: **persistent WAL** on the broker, **broker replication**, and explicit **consumer acknowledgments (ACKs)**.
3. **2PC for exactly-once fails:** coordinating broker and consumer ("can you delete?", "can you commit?") adds heavy latency and blocking.
4. **Fix: idempotent consumers.** The broker gives every message a **unique key**. Consumers track processed keys and **discard duplicates** without re-running side effects.
5. **Caveat:** routing must be **deterministic**, so messages with the same key always reach the **same consumer instance**.

```mermaid
flowchart LR
  P1[Producer] --> B[(Broker<br/>persistent log, replicated)]
  P2[Producer] --> B
  DB[(Primary DB)] -->|CDC change events| B
  B --> C1["Consumer: windowed aggregates<br/>tumbling / hopping / sliding"]
  B --> C2["Consumer: search-index updater<br/>dedupe by message key"]
  C2 --> SI[(Search index)]
  C1 -->|ACK| B
  C2 -->|ACK| B
```

The broker is the hub. Each consumer acknowledges what it processed and deduplicates by key.

### Trade-offs, bottlenecks & solutions

| Problem | Fix | Cost |
| --- | --- | --- |
| O(N²) direct connections | Message broker | One more system to run |
| Unbounded streams | Tumbling / hopping / sliding windows | Window state in consumer memory |
| Duplicate events in hopping windows | Build hops from tumbling buckets | Window granularity fixed by the bucket size |
| Derived stores drift | CDC through the broker | Vendor-specific log format |
| Long-term portability | Event sourcing | Must design domain events up front |
| Duplicates under failure | At-least-once + idempotent consumers | Track processed keys; deterministic routing |
| Exactly-once via 2PC | Rejected | Latency and blocking |

### Beyond the lecture

- *Addition:* Real tools: **Debezium** (CDC from Postgres/MySQL logs into Kafka), **Kafka Streams / Flink** (windowing, L45). The **transactional outbox** pattern is the practical middle ground between CDC and event sourcing.
- *Addition:* Real streams also need **event time vs. processing time** and **watermarks**, to decide when a window is complete despite late, out-of-order events.
- *Addition:* Kafka offers "exactly-once" semantics via idempotent producers plus transactions, but only **within Kafka**. Side effects in external systems still need idempotent consumers.

**Key terms:** stream processing · message broker · tumbling / hopping / sliding window · change data capture · event sourcing · at-least-once delivery · idempotent consumer · exactly-once semantics

## 43. Kafka vs. RabbitMQ - who wins and why?

[Watch L43](https://www.youtube.com/watch?v=_5mu7lZz5X4) · 11:36

RabbitMQ-style in-memory brokers spread independent tasks round-robin and delete them once acknowledged, which suits parallel throughput. Kafka-style log brokers keep an ordered, replayable log on disk, which suits order and durability.

### Core concepts & architectural goals

- **Pick the broker by workload:** independent tasks vs. ordered event streams.
- **Trade-offs:** throughput, ordering, retention/replay, crash durability.

### Detailed technical breakdown

**Step 1: In-memory brokers (RabbitMQ) and round-robin**

1. Brokers pass events between producers and consumers, and workloads differ in what they need: throughput, ordering, retention, durability.
2. **In-memory broker (e.g. RabbitMQ):**
   - Messages sit in **RAM queues** (linked lists or arrays).
   - A delivered message is **locked**, then **deleted** once the consumer sends an **ACK**.
   - For throughput, messages are spread across many consumers **round-robin**.
3. Example: a **YouTube** pipeline encoding uploaded videos, or **Twitter newsfeed cache** fan-out. Tasks are independent, and order across users doesn't matter.
4. **Broken:**
   - **Out-of-order processing:** a slow task on one consumer stalls while later messages on other consumers finish first.
   - **Weak crash durability:** in-memory queue state is lost if nodes crash.
   - **No replay:** messages are deleted on ACK.

**Step 2: Log-based brokers (Kafka, Kinesis) and offsets**

1. Some workloads need **retention, replay or strict ordering**.
2. **Log-based broker (Apache Kafka, AWS Kinesis):**
   - Messages are **appended sequentially** to a log **on disk** and **kept**, not deleted on read.
   - Each consumer tracks an **offset**: its last read position.
3. Example:
   - **Sensor time series:** trailing averages need strict arrival order.
   - **Database CDC:** applying `x = 5` then `x = 7` differs from `x = 7` then `x = 5`.
4. **Ordering vs. throughput:** consumers read a partition **sequentially**, in exact order. One slow message (e.g. **60 seconds**) **blocks everything behind it** in that partition (head-of-line blocking). Scale by **partitioning the topic** across more consumers.

```mermaid
flowchart TB
  subgraph Rabbit["In-memory queue (RabbitMQ)"]
    Q["queue in RAM"] -->|round-robin| W1[Worker 1]
    Q -->|round-robin| W2[Worker 2]
    Q -->|round-robin| W3[Worker 3]
    W1 -.ACK: message deleted.-> Q
  end
  subgraph Kafka["Log-based (Kafka)"]
    L["partition log on disk<br/>0 1 2 3 4 5 6 ..."]
    L -->|offset 4| CA[Consumer group A]
    L -->|offset 1, replaying| CB[Consumer group B]
  end
```

The queue forgets after an ACK. The log remembers, and every consumer keeps its own position.

### Trade-offs, bottlenecks & solutions

| Dimension | RabbitMQ (in-memory queue) | Kafka (log-based) |
| --- | --- | --- |
| Storage | RAM; deleted on ACK | Disk; retained for a configured period |
| Ordering | Not guaranteed with round-robin | Strict within a partition |
| Replay | No | Yes: rewind the offset |
| Throughput model | Parallel workers on one queue | Parallelism = number of partitions |
| Slow message | Only delays itself | Blocks its partition (head-of-line) |
| Fit | Independent tasks: video encoding, emails, cache fan-out | Event streams: CDC, metrics, event sourcing, audit logs |

### Beyond the lecture

- *Addition:* The lecture's "in-memory" framing simplifies modern RabbitMQ, which supports durable queues (and quorum queues, Raft-based) persisted to disk. The key behavioural difference remains: **delete on ACK vs. retain and replay**.
- *Addition:* In Kafka, ordering is per partition, so choose the **message key** (e.g. `user_id`) so that events which must stay ordered share a partition.
- *Addition:* Other options worth naming: **AWS SQS** (managed queue), **SQS FIFO**, **Google Pub/Sub**, **Pulsar** (log + queue semantics), and **Redis Streams** for lightweight cases.

**Key terms:** in-memory message broker · round-robin delivery · ACK · log-based broker · partition · consumer offset · replay · head-of-line blocking

## 44. Stop messing up your stream processing joins!

[Watch L44](https://www.youtube.com/watch?v=oiPCC8G6ufg) · 12:02

Every stream join works by keeping state in the consumer's memory: recent events for stream-stream joins, and a CDC-fed copy of the table for stream-table and table-table joins. That state is what makes joins fast, and also what makes them fragile.

### Core concepts & architectural goals

- **Stream enrichment:** attach context from another stream or table before emitting downstream.
- **Avoid a database call per event:** keep the join data local.
- **Stay current without 2PC:** use CDC.
- **Scale state** by partitioning on the join key.

### Detailed technical breakdown

**Step 1: Stream-stream joins need cached state**

1. Basic stream processing is one producer, then the broker, then one consumer. Real data has relationships, so we need **stream enrichment**.
2. Joining two independent streams: the halves arrive at **different times**.
3. **Broken (naive):** on a stream-1 event, try to match stream 2 immediately without storing anything. The partner usually hasn't arrived yet, so the join fails.
4. **Fix: in-memory consumer cache** (a hash map) holding events for a **time window** (e.g. **5 minutes**). On a stream-1 event, store it. On a stream-2 event, look up the key (e.g. `user_id`), join, and emit to a downstream **sink queue**.
5. Example: a search-and-click tracker. Producer 1 emits search events (`user_id = 22` searches for something), and producer 2 emits click events (`user_id = 22` clicks amazon.com). The cached search lets the later click complete the join.

**Step 2: Stream-table joins via CDC**

1. Joining stream events with a database **table** (e.g. **user demographics**) by calling the remote database **per event** adds heavy network latency and database contention, which throttles throughput.
2. **Fix:** keep a **local copy of the table in the consumer's RAM** for **O(1)** hash joins. Keep it fresh **without 2PC** by streaming the database's write log through the broker with **CDC**.
3. Example: search-term events (`user_id = 22`) joined with age and gender. When a user updates their age, the CDC event updates the consumer's cached copy.

**Step 3: Table-table joins via dual CDC**

1. Joining two tables in real time by **polling** (re-running a bulk SQL join every **5 seconds**) is slow, resource-heavy and not truly real-time.
2. **Fix:** run **CDC on both tables**, turning both into event streams. The consumer keeps **in-memory copies of both** and **incrementally** updates the join as changes arrive from either side.
3. **Large tables:** if they don't fit in one consumer's RAM, **hash-partition both CDC streams on the join key** across many consumers.

```mermaid
flowchart LR
  S1["Search events"] --> B[(Broker)]
  S2["Click events"] --> B
  DB[(Users table)] -->|CDC| B
  B -->|partitioned by user_id| C["Consumer for user_id range<br/>- 5-min window of searches<br/>- in-memory copy of users"]
  C -->|enriched event| Sink[(Sink queue)]
```

Partitioning every input by `user_id` means each consumer holds only the state for its own keys.

### Trade-offs, bottlenecks & solutions

| Join type | State held in consumer | Kept fresh by | Main risk |
| --- | --- | --- | --- |
| Stream-stream | Window of recent events (e.g. 5 min) | Window expiry | Late events miss the window; memory growth |
| Stream-table | Copy of the table | CDC stream | Table must fit in RAM (or be partitioned) |
| Table-table | Copies of both tables | Two CDC streams | Double the state |
| All | In-memory state | (none) | Crash loses state; partition rebalancing (fixed by Flink, L45) |

### Beyond the lecture

- *Addition:* Kafka Streams names these exactly: **KStream-KStream join** (windowed), **KStream-KTable join** (table from a compacted topic), and **KTable-KTable join**. Inputs must be **co-partitioned** on the key.
- *Addition:* For tables too big for memory, frameworks keep join state in local **RocksDB** (an LSM store, L5) with a changelog for recovery.
- *Addition:* A stream-table join is **not** time-consistent by default: you join against the table as it is now, not as it was at event time. Use temporal (versioned) tables when that matters.

**Key terms:** stream enrichment · stream-stream join · stream-table join · table-table join · windowed cache · change data capture · co-partitioning · sink queue

## 45. Apache Flink - A Must-Have For Your Streams

[Watch L45](https://www.youtube.com/watch?v=fYO5-6Owt0w) · 10:57

Flink processes events one at a time with state in memory. Barrier messages produce consistent global snapshots to durable storage, so a crashed node restores its state and replays only the few messages since the last checkpoint, which gives exactly-once state.

### Core concepts & architectural goals

- **Stateful stream processing** (joins, aggregations) that survives crashes.
- **Low latency:** true per-event processing, not micro-batches.
- **Exactly-once effect on state** despite redeliveries.
- **Fast recovery:** no replaying the whole history.

### Detailed technical breakdown

**Step 1: Volatile state and the duplicate-message problem**

1. Joins and aggregations (L44) keep **state in consumer RAM**. A crash loses it, and naive recovery causes **duplicate processing** that corrupts downstream systems.
2. **Micro-batch vs. real time:** **Spark Streaming** pulls events in small batches (e.g. 5 to 10 at a time), while **Flink** processes **each event as it arrives**, so latency is lower. Both offer declarative job management with a central **Job Manager**.
3. **Broken (naive replacement node):** consumer **C2** reads an event, processes it, emits the result to **C3's** queue, then **crashes before acknowledging** its input. A replacement **C4** re-reads the unacknowledged event and **sends it to C3 again**, so C3 processes it twice.
4. Example DAG: a producer feeds two input queues read by C1 and C2, which both feed a sink queue read by C3.

**Step 2: Periodic checkpoints plus replayable logs**

1. **Broken:** rebuilding state by replaying the **entire** stream from the beginning could mean millions or billions of events and **hours or days** of downtime.
2. **Fix:** periodically **snapshot each consumer's state** to durable external storage (e.g. **Amazon S3**). Combined with a **replayable log broker** (Kafka, L43), a crashed node **restores its state from the latest snapshot** and **replays only messages after that checkpoint's offset**.

**Step 3: Barrier messages for consistent global snapshots**

1. **Broken (uncoordinated checkpoints):** if each node snapshots at an arbitrary time, the global checkpoint is **inconsistent**. Some nodes' state reflects events that downstream nodes haven't processed yet, or the reverse.
2. **Fix: barrier messages.** The Job Manager injects lightweight **barrier markers** into the input streams.
   - Barriers flow through the DAG with normal events. Each consumer **snapshots its state to S3 when the barrier reaches it**.
   - A **multi-input consumer** (like C3 joining two queues) **waits until the barrier has arrived on all inputs** before snapshotting (**barrier alignment**).
   - The result is a **causally consistent global snapshot**: every event before the barrier is reflected in every node's state, and nothing after it.
3. **Non-blocking snapshots:** when a barrier arrives, Flink makes an **in-memory copy** of the state and keeps processing without locks. The copy is uploaded to S3 and then garbage-collected.

```mermaid
sequenceDiagram
  participant JM as Job Manager
  participant C1 as C1
  participant C2 as C2
  participant C3 as C3 (two inputs)
  participant S3 as S3
  JM->>C1: inject barrier #7
  JM->>C2: inject barrier #7
  C1->>S3: snapshot state @7
  C1->>C3: events..., barrier #7
  C2->>S3: snapshot state @7
  C2->>C3: events..., barrier #7
  Note over C3: waits for #7 on BOTH inputs (alignment)
  C3->>S3: snapshot state @7
  Note over C1,S3: On crash: restore all from checkpoint 7,<br/>replay Kafka from checkpoint-7 offsets
```

Barrier alignment guarantees the saved states of all nodes describe the same cut through the stream.

### Trade-offs, bottlenecks & solutions

| Problem | Flink's fix | Cost |
| --- | --- | --- |
| Volatile operator state | Periodic snapshots to S3 | Snapshot I/O and storage |
| Full-history replay on crash | Snapshot + replay from its Kafka offset | Requires a replayable source |
| Inconsistent per-node snapshots | Barrier messages + alignment | Multi-input operators briefly buffer while aligning |
| Snapshots pausing processing | In-memory state copy (async upload) | Extra memory during checkpoints |
| Micro-batch latency (Spark Streaming) | Per-event processing | More complex runtime |

### Beyond the lecture

- *Addition:* This is the **Chandy-Lamport** distributed snapshot algorithm, adapted (Flink calls it asynchronous barrier snapshotting).
- *Addition:* Exactly-once **end to end** also needs a **transactional or idempotent sink** (e.g. Kafka transactions, upserts by key). Flink's guarantee covers its internal state.
- *Addition:* Large state lives in the **RocksDB state backend** with **incremental checkpoints**. Watermarks handle late and out-of-order events for event-time windows.

**Key terms:** Apache Flink · stateful stream processing · micro-batch vs. event-at-a-time · checkpoint · barrier message · barrier alignment · consistent global snapshot · replay from offset

## 46. Search Indexes - Why do we need them?

[Watch L46](https://www.youtube.com/watch?v=ty9DQhM32mM) · 7:14

B-tree indexes can't find a word in the middle of a string. An inverted index of tokens can, a sorted token list adds prefix search, a reversed copy adds suffix search, and Lucene packages all of it with fuzzy matching.

### Core concepts & architectural goals

- **Full-text and substring search** over large document collections.
- **Prefix, suffix and typo-tolerant queries** in logarithmic time.
- **Accept extra storage and tokenisation work** to get there.

### Detailed technical breakdown

**Step 1: B-tree indexes can't find words mid-string, so build an inverted index**

1. Apps need **full-text search**, e.g. a keyword across an e-commerce catalog.
2. **Broken:** a standard secondary index (B-tree) sorts text **from its first character**. A term in the middle ("apple" inside "Macintosh Apple Computer") can't be found without a full **linear scan**.
3. **Fix: tokenise and invert.**
   - A **tokenizer** lowercases text and strips spaces, punctuation and trademark symbols, producing distinct **tokens**.
   - An **inverted index** maps each unique token to the **list of document IDs** containing it.
4. Example: "Apple Computer™" becomes tokens `apple` and `computer`, each pointing to that document.

**Step 2: Sort tokens for prefix search**

1. **Broken:** with unsorted tokens, matching a prefix means scanning every token.
2. **Fix:** keep tokens **lexicographically sorted**, so a **binary search (O(log N))** finds every term with a given prefix and its document IDs.
3. Example: all words starting with "c" (cantaloupe, cherry).

**Step 3: A reversed index for suffix search**

1. **Broken:** words with the same **ending** are scattered across a prefix-sorted index.
2. **Fix:** a second inverted index storing every token **reversed** and sorted. To search a suffix, reverse the query and binary-search.
3. Example: words ending in "berry" (blueberry, blackberry, raspberry). Reverse "berry" to `yrreb` and binary-search the reversed index.

**Step 4: Lucene for everything else**

1. **Broken:** real search needs more than prefix and suffix: **fuzzy matching** for typos (using **Levenshtein distance**, the number of character edits between strings), **geographic** search, and **date-range** filters.
2. **Fix: Apache Lucene.** It is an open-source, **single-node** search library built on an **LSM-tree** architecture (L5), with text analysis, tokenisation, fuzzy matching and multi-dimensional search out of the box.

```mermaid
flowchart LR
  D1["doc 1: Apple Computer™"] --> T["Tokenizer<br/>lowercase, strip punctuation/™"]
  D2["doc 2: apple pie recipe"] --> T
  T --> II["Inverted index (sorted)<br/>apple → [1, 2]<br/>computer → [1]<br/>pie → [2]<br/>recipe → [2]"]
  T --> RI["Reversed index (sorted)<br/>elppa → [1, 2]<br/>retupmoc → [1] ..."]
  Q1["prefix 'app*'"] -->|binary search| II
  Q2["suffix '*ter'"] -->|reverse 'ret', binary search| RI
```

One sorted token list answers prefixes. A second, reversed list answers suffixes.

### Trade-offs, bottlenecks & solutions

| Problem | Fix | Cost |
| --- | --- | --- |
| B-tree can't find mid-string terms | Tokenise + inverted index | Index size; tokenisation CPU on write |
| Prefix queries | Sorted tokens + binary search | (none extra) |
| Suffix queries | Reversed-token index | A second index to store and update |
| Typos, geo, dates | Lucene (fuzzy via Levenshtein, etc.) | Single node only, so it must be distributed (L47) |
| Storing full documents in the index | Faster responses | More disk |

### Beyond the lecture

- *Addition:* Real analyzers also apply **stemming or lemmatisation** (running → run), **stop-word** removal and synonyms. Ranking typically uses **BM25** (a TF-IDF successor).
- *Addition:* Arbitrary infix search ("*ppl*") is usually done with **n-gram tokenisation** rather than reversed indexes, trading index size for flexibility.
- *Addition:* Postgres full-text search (`tsvector` + GIN index) is often enough for small and medium apps before adding a dedicated search engine.

**Key terms:** search index · tokenization · inverted index · posting list · prefix search · suffix (reversed) index · Apache Lucene · Levenshtein distance · fuzzy matching

## 47. What's ElasticSearch Used For?

[Watch L47](https://www.youtube.com/watch?v=wmCWCVAl1Us) · 7:01

Elasticsearch turns single-node Lucene into a distributed search service. It uses local indexes to avoid duplicating documents, recommends sharding by an entity key to avoid scatter-gather, and caches sub-query clauses rather than whole queries.

### Core concepts & architectural goals

- **Distribute Lucene:** REST API, sharding, replication, monitoring.
- **Keep storage sane** across partitions.
- **Avoid scatter-gather latency** where possible.
- **Speed up repeated filters** in composite queries.

### Detailed technical breakdown

**Step 1: Lucene is one node; Elasticsearch distributes it**

1. Lucene is a powerful **single-node** library, not a managed distributed service. Running it across a cluster yourself means building REST APIs, partitioning, replication pipelines and monitoring by hand.
2. **Elasticsearch** is a distributed wrapper around Lucene that provides:
   - An **HTTP REST API** and its own query DSL.
   - **Automated sharding.**
   - **Single-leader index replication**, coordinated by a cluster coordination service.
   - Built-in **visualisation and monitoring** tools.
3. Example: index, update and search documents across a cluster with HTTP JSON requests, without managing raw Lucene instances.

**Step 2: Local vs. global search indexes**

1. **Global search index:** all document IDs for a token (e.g. "cherry") live on **one** partition.
2. **Broken:** Elasticsearch often stores **full documents** inside the inverted index (multi-megabyte payloads). Putting them on global token partitions **duplicates large documents across the cluster** and destroys the storage benefit of partitioning.
3. **Fix: local search indexes.** Documents are partitioned across nodes, and each node keeps a local inverted index of **only its own documents**.
4. **New cost:** every search is **scatter-gather**. It is broadcast to every partition and the results are merged on a **coordinator node**, which adds latency.
5. **Optimisation:** shard by an **entity partition key** where you can. Example: **Facebook Messenger** search partitioned by `chat_id`, so searching one conversation hits **one** node.

**Step 3: Cache sub-queries, not whole queries**

1. **Broken (full-query caching):** caching exact query results misses constantly, because composite queries vary ("\[item A\] on sale" vs. "\[item B\] on sale").
2. **Fix: sub-query / clause caching.** Break the query into clauses and **cache common ones independently** in memory, e.g. the result set of `on_sale = true`. At query time, combine the cached clause with the specific term search.
3. Example: on Amazon, few people search for one specific item "on sale", but **millions** use the `on_sale` filter. Caching that clause in RAM speeds up everyone's composite queries.

```mermaid
flowchart TB
  Q["Search: 'cherry' AND on_sale=true"] --> CO[Coordinator node]
  CO -->|scatter| S1["Shard 1<br/>local inverted index<br/>+ cached on_sale bitset"]
  CO -->|scatter| S2["Shard 2<br/>local inverted index<br/>+ cached on_sale bitset"]
  CO -->|scatter| S3["Shard 3<br/>local inverted index<br/>+ cached on_sale bitset"]
  S1 & S2 & S3 -->|gather top hits| CO
  CO --> R[Merged results]
  M["Search within chat_id=42"] -->|routed: 1 shard| S2
```

General searches fan out to every shard. Searches scoped by the partition key go to exactly one.

### Trade-offs, bottlenecks & solutions

| Problem | Fix | Cost |
| --- | --- | --- |
| Running Lucene on many nodes | Elasticsearch: REST, sharding, replication | Another distributed system to operate |
| Global index duplicates big documents | Local (per-shard) indexes | Scatter-gather on every query |
| Scatter-gather latency | Shard by an entity key (e.g. `chat_id`) | Only helps queries scoped to that key |
| Full-query cache misses | Clause / filter caching | Memory for cached bitsets |

### Beyond the lecture

- *Addition:* Elasticsearch is **near-real-time**. New documents become searchable after a **refresh** (default about 1 s), so it's eventually consistent with your primary database. Feed it via CDC (L42) rather than dual writes.
- *Addition:* Treat Elasticsearch as a **derived store**, not the source of truth. Keep the primary data in a database and rebuild indexes when needed.
- *Addition:* Common uses: product search, log analytics (the ELK stack: Elasticsearch, Logstash, Kibana), autocomplete. **OpenSearch** is the Apache-licensed fork.

**Key terms:** Elasticsearch · Lucene wrapper · shard / replica · local inverted index · global index · scatter-gather · coordinator node · partition-key routing · clause / filter caching

## 48. How are Time Series Databases SO FAST?

[Watch L48](https://www.youtube.com/watch?v=fUpYLwzGtW0) · 8:06

Time series databases are fast because their storage matches the access pattern: columns per metric, a grid of small chunks by source and time, local LSM ingest, and expiry by dropping whole chunk files.

### Core concepts & architectural goals

- **Access pattern:** queries by **time range** and **data source**, touching one or two metrics.
- **Read only what's needed** and keep the cache clean.
- **High-rate ingest.**
- **Cheap expiry** of old data, which is a primary operation, not an afterthought.

### Detailed technical breakdown

**Step 1: Store each metric as a column**

1. Time series data (application logs, system metrics, IoT sensor readings) is defined by **time-range access**.
2. **Broken:** row storage forces reads to drag unneeded attributes off disk and pollutes the memory cache.
3. **Fix: column-oriented storage**, with each metric in its own file (L14).
4. Example: querying only **temperature** (or rejection count) over time reads just that compressed column, which gives better locality and **CPU cache fit**.

**Step 2: Hypertables, a grid of chunk tables by source × time**

1. **Broken:** one big table with one big index pulls **adjacent but irrelevant** time ranges and sensors into RAM.
2. **Fix: a hypertable**, split into a **2D grid of small chunk tables**: one axis is the **data source** (sensor), the other is a **time window**.
3. Example: a **3 × 3** grid of 3 sensors × 3 one-hour windows (1:00 to 2:00, 2:00 to 3:00, 3:00 to 4:00). A query for **sensor 3 between 1:00 and 2:00** loads **only that one chunk** into RAM.

**Step 3: Fast ingest with local chunks plus an LSM buffer**

1. **Broken:**
   - Putting a sensor's chunks on **remote** nodes sends every write across the network.
   - Writing high-frequency data straight into sorted disk files causes disk I/O bottlenecks.
2. **Fix:**
   - **Co-locate** a sensor's chunk tables on the node that receives that sensor's writes.
   - Write into an in-memory **LSM tree (memtable)**, then flush sorted SSTables to disk (L5).
3. Example: sensor 1's chunk lives on the node receiving sensor 1's telemetry, and memtables absorb bursts in RAM.

**Step 4: Expire data by dropping whole chunks**

1. **Broken:** LSM deletes need **tombstones** plus later **compaction**. Expiring millions of aged rows that way costs as much as writing them.
2. **Fix:** each time window is its own chunk file, so **expiry = drop (or overwrite) the whole file** in one step. There are no tombstones and no compaction.
3. Example: delete all **1:00** data by dropping the 1:00 chunk file, instead of writing millions of tombstone keys.

```mermaid
flowchart TB
  subgraph Hyper["Hypertable: sensor × hour chunks"]
    direction LR
    a1["S1 · 1:00"] --- a2["S1 · 2:00"] --- a3["S1 · 3:00"]
    b1["S2 · 1:00"] --- b2["S2 · 2:00"] --- b3["S2 · 3:00"]
    c1["S3 · 1:00"]:::hit --- c2["S3 · 2:00"] --- c3["S3 · 3:00"]
  end
  Q["Query: sensor 3, 1:00-2:00"] -->|loads one chunk| c1
  X["Retention: drop 1:00"] -.drop files.-> a1 & b1 & c1
  classDef hit fill:#bbf7d0
```

Queries load one cell of the grid. Retention drops a whole column of it.

### Trade-offs, bottlenecks & solutions

| Problem | Fix | Cost |
| --- | --- | --- |
| Reading whole rows for one metric | Column-oriented storage | Slower single-point full-row reads |
| Caching irrelevant time/sensor data | Source × time chunk grid (hypertable) | Many small files and metadata |
| Network hops on ingest | Chunks local to the receiving node | Uneven load if sources are uneven |
| Disk I/O on high-rate writes | LSM memtable buffering | Compaction work |
| Tombstone-based expiry | Drop whole chunk files | Retention granularity = chunk size |

### Beyond the lecture

- *Addition:* "Hypertable" is **TimescaleDB's** term (a PostgreSQL extension). Others: **InfluxDB**, **Prometheus** (metrics, local TSDB), **ClickHouse** and **QuestDB**.
- *Addition:* Time series engines also **downsample** (e.g. keep 1-second data for a week and 1-hour rollups for a year) and use specialised compression such as delta-of-delta timestamps and XOR-encoded floats (Gorilla), often 10× or more.
- *Addition:* Watch out for **high cardinality** (too many unique series, e.g. tagging by user ID). It's the most common way to overload a metrics database.

**Key terms:** time series data · column-oriented storage · hypertable · chunk table · source × time partitioning · LSM buffering · chunk dropping (retention) · downsampling (addition)

## 49. How are Graph Databases So Fast?? (Neo4j)

[Watch L49](https://www.youtube.com/watch?v=Sdw_D-Gllac) · 9:32

Native graph databases store direct pointers between nodes and edges (index-free adjacency), so each hop is O(1) regardless of graph size. Relational and document stores pay two O(log N) index lookups per hop.

### Core concepts & architectural goals

- **Fast multi-hop traversal** (friends of friends, recommendations, fraud rings).
- **Hop cost independent of total graph size.**
- **ACID updates on connected subgraphs**, even across partitions, without freezing the cluster.

### Detailed technical breakdown

**Step 1: Relational graphs pay two index lookups per hop**

1. Graph data is **nodes** and **edges** (directed or undirected) with properties, e.g. a social network.
2. **Non-native graphs in SQL:** many-to-many relationships use a **join table** of foreign keys (e.g. a `flirting` table with `from` and `to` IDs).
3. Each hop needs **two O(log N) binary searches**: one on the edge table's index, then one on the node table's index. Traversal **slows as the graph grows**.
4. Example: a `people` table plus a `flirting` table. To find whom person **5** messaged, binary-search `flirting` for 5 (finding targets **2 and 3**), then binary-search `people` for 2 and 3. (Jordan's version uses celebrity names for the joke.)

**Step 2: Document stores embed neighbor IDs, but still look them up**

1. A non-relational store improves locality by **embedding the list of neighbor IDs** inside the source node's document (e.g. person 5's document lists `[2, 3]`). This removes the edge-table lookup.
2. **Still broken:** fetching each neighbor still needs an **O(log N)** search on the node index. Embedding **full** neighbor documents instead would cause massive duplication.

**Step 3: Native graph storage and index-free adjacency (Neo4j)**

1. **Native graph databases** store **direct physical pointers** (memory or disk addresses):
   - Each **node** points to its **first edge record** in an edges store.
   - Each **edge record** points to its **target node's address** and to the **next edge** of the same node.
2. Traversal is **pointer hopping**: each hop is **O(1)**, with **no index searches**, regardless of total graph size.
3. Example: person 5's node points to **edge 10**. Edge 10 points to person 2's node and has a "next edge" pointer to **edge 3**, which points to person 3's node.

**Step 4: Distributed updates, keeping 2PC local**

1. Updates to a connected subgraph (e.g. add **+3** to a node and all its neighbors) need ACID: a **WAL** and **locks** to prevent races.
2. When connected nodes live on **different partitions**, multi-node updates need **distributed transactions**.
3. **Fix:** run **2PC only among the partitions in the active traversal**, with one node as coordinator and the affected neighbors as participants. Unrelated nodes on other partitions keep serving queries without blocking.
4. Example: updating 3 connected nodes across partitions uses one of them as the 2PC coordinator, while an unrelated 4th node keeps processing normally.

```mermaid
flowchart LR
  N5["Node: person 5"] -->|first edge| E10["Edge 10<br/>to: person 2<br/>next: edge 3"]
  E10 -->|target ptr| N2["Node: person 2"]
  E10 -->|next edge ptr| E3["Edge 3<br/>to: person 3<br/>next: null"]
  E3 -->|target ptr| N3["Node: person 3"]
```

Every arrow is a stored address, so following it costs O(1) with no index search.

### Trade-offs, bottlenecks & solutions

| Storage approach | Cost per hop | Weakness |
| --- | --- | --- |
| Relational join table | 2 × O(log N) index searches | Slows as the graph grows |
| Document with embedded neighbor IDs | 1 × O(log N) per neighbor | Still index lookups; embedding full docs duplicates data |
| Native graph (index-free adjacency) | O(1) pointer hop | Pointers are hard to partition; cross-partition hops are slow |
| Cross-partition updates | Localized 2PC among involved nodes | Latency; locks on the subgraph |

### Beyond the lecture

- *Addition:* Graphs are hard to shard: any cut leaves edges that cross partitions, and a cross-partition hop is a network call. Many graph deployments stay on one large machine with replicas for reads.
- *Addition:* Query languages: **Cypher** (Neo4j), **Gremlin** (TinkerPop), and **GQL** (an ISO standard since 2024).
- *Addition:* Use a graph database when queries are deep traversals of variable length. For one-hop lookups (followers of X), a relational or wide-column table is simpler and faster.

**Key terms:** native vs. non-native graph database · join table · index-free adjacency · edge record / next-edge pointer · pointer hopping · localized 2PC · Neo4j · Cypher (addition)

## 50. GeoSpatial Indexes - Why You Need Them

[Watch L50](https://www.youtube.com/watch?v=9BewOp5Gaw8) · 12:23

Geohashes and quadtrees turn 2D locations into 1D string prefixes, so an ordinary sorted index can answer "what's near me". Add neighbouring-box searches, an exact distance filter and density-based sharding.

### Core concepts & architectural goals

- **Proximity queries:** find every point within radius r of (x, y).
- **Reuse standard 1D indexes** for a 2D problem.
- **Correctness at box boundaries.**
- **Balance load** despite wildly uneven population density.

### Detailed technical breakdown

**Step 1: One-dimensional indexes can't do 2D proximity**

1. Location apps (**Yelp, Uber, Tinder**) need all points within a radius of the user on a 2D plane. Jordan's example: "singles in your area" around **(2, 2)**.
2. **Index by x alone:** returns points with similar x that may be miles away vertically, and **misses** a nearby diagonal point like **(3, 1)**.
3. **Index by y alone:** the same flaw, rotated.
4. **Core limit:** a standard index orders **one dimension** only.

**Step 2: Geohashes / quadtrees as prefix bounding boxes**

1. **Recursively divide** the plane into quadrants labelled **A, B, C, D**, then subdivide each (C becomes CA, CB, CC, CD; CB becomes CBA, CBB, CBC, CBD; and so on).
2. Every point inside a box shares that box's **string prefix**. Everything in box CBA starts with "CBA".
3. Store points sorted by geohash in a **normal index**. "All points in box CBA" becomes a lexicographic **range query** from `"CBA"` up to `"CBB"`, which is an **O(log N)** binary search.

**Step 3: Radius queries span neighbouring boxes**

1. **Broken (single box):** a user near the **edge or corner** of a box, e.g. at **(1.7, 1.7)** in the top-right of box **BCB**, has a **1-mile** radius that crosses into adjacent boxes (e.g. **BA**, **BDA**). Searching only the user's own box misses close points just across the line.
2. **Fix:**
   1. Compute the user's geohash box from GPS coordinates.
   2. Find every **neighbouring box that overlaps the radius**.
   3. Run an **O(log N)** prefix search for each box.
   4. Filter candidates by exact distance with the **Pythagorean theorem** (a² + b² = c²).

**Step 4: Geo-sharding by density**

1. **Broken (equal-area shards):** population is wildly uneven. Cities pack **millions of points** into tiny areas, while rural regions are sparse.
2. **Fix: geo-sharding by point density.** **New York City** gets its own shard, while **Colorado, Oklahoma and Wyoming** together share one.

```mermaid
flowchart TB
  W["World"] --> A[A] & B[B] & C[C] & D[D]
  C --> CA[CA] & CB[CB] & CC[CC] & CD[CD]
  CB --> CBA["CBA<br/>prefix range: 'CBA' to 'CBB'"] & CBB[CBB] & CBC[CBC] & CBD[CBD]
  U["User near a box corner"] -.search own box + overlapping neighbours,<br/>then exact distance filter.-> CBA
```

Each level of the tree adds one character, so nearby points share long prefixes and sit next to each other in a sorted index.

### Trade-offs, bottlenecks & solutions

| Problem | Fix | Cost |
| --- | --- | --- |
| 1D indexes ignore 2D distance | Geohash / quadtree prefixes | Encoding step on every write |
| Box search is approximate | Exact distance filter (Pythagoras) | CPU per candidate |
| Radius crosses box boundaries | Search overlapping neighbour boxes | Several range queries per request |
| Uneven density | Shard by point density | Rebalancing as density shifts |

### Beyond the lecture

- *Addition:* Real implementations: **Redis GEO** (geohash in a sorted set, L54), **PostGIS** (R-tree via GiST), **Elasticsearch geo\_point**, Uber's **H3** (hexagonal cells) and Google's **S2** (cells on a sphere).
- *Addition:* On a sphere, use the **haversine** formula instead of flat Pythagoras for real distances. Pythagoras is fine as a cheap pre-filter over small areas.
- *Addition:* For moving objects (drivers), keep current locations in memory (e.g. Redis GEO) and update every few seconds. Disk-based spatial indexes struggle with that write rate.

**Key terms:** geospatial index · geohash · quadtree · prefix range query · neighbouring-box search · Pythagorean / haversine distance · geo-sharding · H3 / S2 (addition)

## 51. Introduction to Distributed Caching

[Watch L51](https://www.youtube.com/watch?v=crPoHnhkjFE) · 10:55

Caching keeps hot data in memory to cut latency and shield the database. You choose between a cache inside each app server (fastest, but tied to that server) and a separate cache cluster (scalable and durable across restarts, at the cost of one extra hop).

### Core concepts & architectural goals

- **The memory hierarchy, applied to systems:** like a CPU's L1, L2 and L3 caches, avoid slow trips to disk-backed databases.
- **Lower latency** and **database shielding.**
- **Maximise hit rate** and know the price of a miss.
- **Manage staleness.**

### Detailed technical breakdown

**Step 1: Why cache, and what it costs**

1. Operating systems use CPU caches (L1, L2, L3) to avoid slow RAM and disk. Distributed systems have the same problem: repeatedly querying disk-backed databases over the network adds latency and overloads database hardware.
2. **Benefits:**
   - **Faster reads and writes:** hot data sits in RAM, not on disk.
   - **Skip network calls:** serve from local memory.
   - **Database shielding:** repeated requests (e.g. identical home feeds) are served from cache, leaving the database for unique work.
3. **Costs:**
   - **Expensive misses:** a miss pays the cache lookup, then the database query, then **backfilling** the cache.
   - **Consistency complexity:** multiple caches can hold stale or inconsistent data.

**Step 2: Cache on the app servers, routed with consistent hashing**

1. **What to cache:** database query results, computed results, and popular **static assets**.
2. **Server-local caching:** keep the cache in the RAM of the app servers handling requests.
3. Example: checking your **Tinder likes** over and over. They update rarely, so cache the result on the app server instead of querying the database each time.
4. **Broken (random load balancing):** if requests for one user land on random servers, each server lacks that user's cached data, and **hit rates collapse**.
5. **Fix:** **consistent hashing** on the load balancer (L27, L57) sends a given `user_id` to the **same** app server every time.
6. **Still broken overall:**
   - Cache size is **capped by app-server RAM**.
   - A **restart or crash wipes** that server's cache.
   - Cache memory **can't scale independently** of compute.

**Step 3: A dedicated global cache cluster**

1. **Fix:** an independent **cache tier** (e.g. **Redis** or **Memcached**, L54) between app servers and databases.
2. **Benefits:** cache memory **scales independently** of app servers, and app restarts don't wipe cached state.
3. **Trade-off:** an **extra network hop** on every cache access, plus more distributed infrastructure to keep fault tolerant.

```mermaid
flowchart LR
  U[Users] --> LB["Load balancer<br/>consistent hash on user_id"]
  LB --> A1["App server 1<br/>local cache (RAM)"]
  LB --> A2["App server 2<br/>local cache (RAM)"]
  A1 & A2 -->|miss| GC[("Global cache cluster<br/>Redis / Memcached")]
  GC -->|miss| DB[(Database)]
  DB -.backfill.-> GC
```

The two layers combine: a local cache for the hottest data, and a shared cluster in front of the database.

### Trade-offs, bottlenecks & solutions

| Option | Latency | Capacity | Survives app restart | Main cost |
| --- | --- | --- | --- | --- |
| No cache | Database round-trip every time | n/a | n/a | Database load |
| Server-local cache | Fastest, no extra hop | App-server RAM | No | Needs consistent hashing; cold after restarts |
| Global cache cluster | One extra hop | Scales independently | Yes | More infrastructure; network hop |
| Any cache | Miss = cache + database + backfill | (none) | (none) | Staleness and invalidation |

### Beyond the lecture

- *Addition:* The default read pattern is **cache-aside**: the app reads the cache, and on a miss reads the database and fills the cache with a **TTL**. Write strategies come next in L52.
- *Addition:* Watch for the **thundering herd / cache stampede**: a hot key expires and thousands of requests hit the database at once. Fixes are request coalescing (single-flight), early refresh, and jittered TTLs.
- *Addition:* Measure **hit ratio**. Below about 80 to 90% for hot paths, a cache adds latency and complexity without much benefit.

**Key terms:** distributed caching · cache hit / miss · miss penalty · backfill · database shielding · server-local cache · consistent hashing · global cache layer · cache-aside (addition)

## 52. Distributed Cache Writes: What You Have To Know

[Watch L52](https://www.youtube.com/watch?v=ULgXBImWVWQ) · 12:01

There are three ways to write through a cache. Write-around keeps writes simple and pays with a miss afterwards. Write-through keeps the cache fresh and pays in write latency. Write-back makes writes fastest and pays with possible data loss.

### Core concepts & architectural goals

- **Keep cache and database consistent** when data changes.
- **Balance** write latency, post-write read misses, complexity and crash safety.

### Detailed technical breakdown

**Step 1: Write-around (write to the database, skip the cache)**

1. A cache speeds up reads, but writes raise the question of keeping the cache and the database consistent.
2. **Write-around:** the app writes **directly to the database**, bypassing the cache. The database stays the single source of truth.
3. Two ways to deal with the stale cached copy:
   - **TTL expiry:** the cache keeps serving the old value until its **time-to-live** expires. The next read then misses, fetches the new value and repopulates the cache.
   - **Cache invalidation:** right after the database write, the writer **deletes the key** from the cache. The next read misses and fetches fresh data.
4. Example: Kate Upton updates Jordan's rating from **9 to 10** in the database.
   - With TTL, users keep reading **9** until the TTL expires ("Wednesday") and 10 is loaded.
   - With invalidation, Kate clears the `Jordan` key right away, and the next read gets 10.
5. **Broken:** every write **guarantees a slow miss** on the next read.

**Step 2: Write-through (write the cache, which writes the database)**

1. Write-around costs a miss plus an extra hop on the first read after every write.
2. **Write-through:** the app writes to the **cache**, which **synchronously** writes through to the database before returning success. The next read is a hit.
3. Example: Karina Kopp updates Jordan's rating 9 to 10 in the cache, and the cache proxies the write to the database.
4. **Broken:** a glitch or crash can let the write **succeed in one layer and fail in the other**, so cache and database diverge.
5. Options:
   - **2PC** between cache and database: strict consistency, but several sequential round-trips make writes **very slow**.
   - **No 2PC ("YOLO"):** accept occasional inconsistency for faster writes.

**Step 3: Write-back / write-behind (write the cache only, flush later)**

1. Waiting on both layers (especially with 2PC) makes writes slow.
2. **Write-back:** write **only** to the in-memory cache and **acknowledge immediately**. The cache flushes to the database **asynchronously**, in **mini-batches**.
3. Example: Megan Fox submits ratings for Jordan (**10**), MGK (**2**) and Trump (**1**). All three land in cache RAM instantly and go to the database as **one batched** network payload.
4. **Broken:**
   - **Stale database reads:** a service reading the database directly before the flush sees old data.
   - **Data loss on crash:** if the cache node dies before flushing, those writes are **gone**.
5. **Patch: distributed locks** to block database reads until pending flushes complete. That adds complexity and latency, and **defeats the purpose** of write-back.

```mermaid
sequenceDiagram
  participant App
  participant Cache
  participant DB
  Note over App,DB: Write-around
  App->>DB: write
  App->>Cache: invalidate key (or wait for TTL)
  Note over App,DB: Write-through
  App->>Cache: write
  Cache->>DB: write (synchronous)
  DB-->>Cache: ok
  Cache-->>App: ok
  Note over App,DB: Write-back
  App->>Cache: write
  Cache-->>App: ok (instant)
  Cache--)DB: batched flush later (lost if cache dies first)
```

The further the database write moves from the client's critical path, the faster the write and the weaker the guarantee.

### Trade-offs, bottlenecks & solutions

| Strategy | Write latency | Read after write | Consistency risk | Best for |
| --- | --- | --- | --- | --- |
| Write-around (+TTL or invalidation) | Database speed | Miss, then fill | Stale until TTL (if not invalidated) | Write-heavy data rarely re-read soon |
| Write-through | Cache + database (slow; slower with 2PC) | Hit | Divergence if no 2PC | Read-after-write-heavy data |
| Write-back | Memory speed | Hit | Data loss on crash; stale database | Very high write rates that tolerate loss |

### Beyond the lecture

- *Addition:* The most common production combination is **cache-aside reads + write-around with invalidation (delete on write)**. Prefer **delete** over **update** on write, so concurrent writers can't race stale values into the cache.
- *Addition:* Invalidate via **CDC** (L42), listening to the database's change stream, so every writer, including batch jobs, keeps the cache correct.
- *Addition:* Write-back appears inside databases (buffer pools, page caches) and in counters and analytics pipelines, where losing a few seconds of increments is acceptable.

**Key terms:** write-around · cache invalidation · TTL · write-through · write-back (write-behind) · mini-batching · 2PC · cache-aside (addition)

## 53. Cache Evictions: Don't Mess Them Up

[Watch L53](https://www.youtube.com/watch?v=4wEQ9_tkqvE) · 7:51

When the cache is full, something must go. FIFO ignores usage, LRU (hash map plus doubly linked list) is the O(1) default, LFU respects long-term popularity at the cost of complexity, and random eviction spends no memory on bookkeeping.

### Core concepts & architectural goals

- **RAM is small and expensive**, so evict wisely to maximise the hit rate.
- **O(1) operations** for get, put and evict.
- **Exploit temporal locality:** recently used data tends to be used again.
- **Mind metadata overhead** when memory is tight.

### Detailed technical breakdown

**Step 1: Limited RAM; FIFO is the naive policy**

1. Caches live in fast but **expensive, limited** RAM. When full, older entries must go, ideally not the hot ones.
2. Example: a small cache of view counts for **Jordan, Gaurav Sen, Joe Rogan and PewDiePie**. When Gaurav's new entry arrives in a full cache, unguided eviction could drop **Jordan's frequently read** entry and keep unused **PewDiePie** data.
3. **FIFO:** a **queue (linked list)**. New entries join the tail, and the head is evicted.
4. **Broken:** it evicts by **insertion age only**. A key read **thousands of times** still gets evicted once enough new entries push it to the head.

**Step 2: LRU with a hash map plus a doubly linked list**

1. **LRU:** evict the entry **not accessed for the longest time**. Recently read data stays, whatever its insertion time.
2. **O(1) implementation:**
   - **Hash map:** key → node in a **doubly linked list**.
   - **Doubly linked list:** ordered from **head (most recent)** to **tail (least recent)**.
   - **On read/update:** find the node via the hash map, then splice it out and move it to the head, in O(1).
   - **On evict:** remove the **tail**, in O(1).
3. Example: adding **Gaurav's** entry pushes **PewDiePie** (the stalest, at the tail) out. When **Jordan's** count is read, his node moves to the head.

**Step 3: LFU for frequency**

1. **Broken (LRU):** a cold key read **once** after a long gap jumps to the head and can evict a key that was hit **hundreds of times** in the last hour.
2. **LFU:** track each key's **access count** and evict the **lowest**.
3. Example: Jordan **8** accesses, PewDiePie **6**, Joe Rogan **4**, so **Joe Rogan** is evicted.
4. **Cost:** it needs **frequency buckets** of linked lists linked together, and moving nodes between buckets is fiddly. It's a "**LeetCode Hard**" implementation compared with LRU.

**Step 4: Random eviction**

1. **Broken (all of the above):** FIFO, LRU and LFU all spend RAM on **metadata**: pointers, timestamps, counts.
2. **Random eviction:** evict a random key. The **hit rate is lower**, but there is **zero tracking metadata**, which helps when every byte of RAM must hold data.

```mermaid
flowchart LR
  subgraph LRU["LRU = hash map + doubly linked list"]
    HM["Hash map<br/>key → node"] -.-> J
    H[HEAD<br/>most recent] --> J[Jordan] --> G[Gaurav] --> R[Rogan] --> P["PewDiePie"] --> T[TAIL<br/>evict here]
  end
  RD["read(Jordan)"] -->|"O(1): unlink, move to head"| H
  NW["put(new) when full"] -->|"O(1): drop tail"| T
```

The hash map finds any node in O(1). The doubly linked list moves or removes it in O(1).

### Trade-offs, bottlenecks & solutions

| Policy | Evicts | Complexity | Metadata | Weakness |
| --- | --- | --- | --- | --- |
| FIFO | Oldest inserted | O(1), queue | Small | Ignores usage |
| LRU | Least recently used | O(1), hash map + DLL | Two pointers per entry | One-off scans flush hot keys |
| LFU | Least frequently used | O(1) with frequency buckets (tricky) | Counts + buckets | Old popular keys linger; complex |
| Random | Any key | O(1) | None | Lower hit rate |

### Beyond the lecture

- *Addition:* Redis uses **approximated LRU/LFU**: it samples a few keys (default 5) and evicts the best candidate, avoiding the full linked-list overhead. Policies include `allkeys-lru`, `allkeys-lfu`, `volatile-ttl` and `noeviction`.
- *Addition:* Modern caches use hybrids such as **TinyLFU / W-TinyLFU** (Caffeine) and **ARC**, which combine recency and frequency and resist scans.
- *Addition:* "Design an LRU cache" is a classic coding question. The hash map plus doubly linked list in this lecture is the exact expected answer.

**Key terms:** eviction policy · FIFO · LRU · hash map + doubly linked list · LFU · frequency buckets · random eviction · temporal locality · hit rate

## 54. Redis vs. Memcached - Who Wins?

[Watch L54](https://www.youtube.com/watch?v=Gyy1SiE8avE) · 8:24

Memcached is a bare-bones, multi-threaded string cache sharded with a consistent hash ring. Redis is a single-threaded, feature-rich data-structure store with fixed partitions, an optional WAL and built-in replication.

### Core concepts & architectural goals

- **A dedicated cache tier** so cache memory scales independently of app servers and survives their restarts.
- **Pick by need:** raw, simple string throughput vs. rich structures, atomicity and replication.

### Detailed technical breakdown

**Step 1: Why a separate cache tier; Memcached is the simple option**

1. Caches on app servers or client devices are **capped by that machine's RAM** and **wiped on restart**. A dedicated, non-relational **in-memory layer** fixes both.
2. **Memcached:**
   - A lightweight, **bare-bones** in-memory **key-value** store.
   - **Multi-threaded** out of the box.
   - Shards keys across nodes with a **consistent hash ring** (e.g. keys A to J on node 1), so a user's requests reliably hit the same node.
   - Evicts with **LRU** (O(1) hash map + doubly linked list, L53).
3. **Broken:** it's very basic. It stores plain **string values**, with **no complex data structures**, **no built-in persistence or WAL**, and **no built-in single-leader replication**.

**Step 2: Redis: data structures, single-threaded, fixed partitions**

1. **Broken (Memcached):** developers must build data structures, locking and replication themselves in application code.
2. **Redis** natively supports in-memory **hash maps, sorted sets and geospatial indexes**, among others.
3. Cluster and state management:
   - **Fixed partitioning + gossip:** a **fixed number of partitions** (e.g. **12**) is spread across nodes rather than a dynamic hash ring. Nodes share health via **gossip**, and if a node dies, the survivors **reassign its partitions**.
   - **Single-threaded (actual serial execution, L11):** isolated, atomic operations without lock contention.
   - **Optional WAL** for atomic operation recovery, plus **built-in single-leader replication**.

```mermaid
flowchart TB
  subgraph MC["Memcached"]
    ring["Consistent hash ring"] --> m1["Node 1<br/>multi-threaded<br/>strings, LRU"]
    ring --> m2["Node 2"]
    ring --> m3["Node 3"]
  end
  subgraph RD["Redis Cluster"]
    slots["Fixed partitions<br/>(e.g. 12 in lecture; 16,384 slots in practice)"] --> r1["Primary A<br/>single-threaded<br/>hashes, sorted sets, geo"]
    slots --> r2["Primary B"]
    r1 --> r1r["Replica"]
    r2 --> r2r["Replica"]
    r1 <-.gossip.-> r2
  end
```

Memcached scales by adding threads and nodes to a ring. Redis scales by moving fixed slots between primaries, each with replicas.

### Trade-offs, bottlenecks & solutions

| Dimension | Memcached | Redis |
| --- | --- | --- |
| Data model | Plain strings | Strings, hashes, lists, sets, sorted sets, geo, streams |
| Threading | Multi-threaded | Single-threaded command execution |
| Partitioning | Client-side consistent hash ring | Fixed hash slots, reassigned via gossip |
| Persistence | None | Optional WAL (AOF) and snapshots |
| Replication | None built in | Built-in single-leader |
| Atomicity | Per-key get/set (+CAS) | Atomic commands, transactions, Lua scripts |
| Pick when | Simple, very high-throughput string caching | You need structures, replication or atomic operations |

### Beyond the lecture

- *Addition:* Real Redis Cluster uses **16,384 hash slots**. The lecture's "12 partitions" is illustrative. Persistence is **AOF** (append-only file, the WAL) and/or **RDB** snapshots.
- *Addition:* Classic Redis uses in system design: **leaderboards** (sorted sets), **rate limiters** (`INCR` + `EXPIRE`), **distributed locks** (`SET NX PX`, with caveats), **geo search** (L50), **pub/sub**, **session stores**.
- *Addition:* Recent Redis versions use I/O threads for networking while keeping command execution single-threaded. **Valkey** (a Linux Foundation fork) and **DragonflyDB** are drop-in alternatives worth knowing.

**Key terms:** Memcached · Redis · in-memory key-value store · consistent hash ring · fixed partitions / hash slots · gossip protocol · single-threaded execution · WAL (AOF) · single-leader replication

## 55. Content Delivery Networks - You Need Them

[Watch L55](https://www.youtube.com/watch?v=h5YK640kwXY) · 8:21

A CDN caches big static files on edge servers near users, cutting latency and origin load. Push content in advance when demand is predictable, and pull it on demand when it isn't.

### Core concepts & architectural goals

- **Static content** (video, audio, images, HTML) is written once and read many times.
- **Shorten physical distance:** serve from an edge node near the user.
- **Shield the origin** from bulk download traffic.
- **Choose a population strategy:** push vs. pull.

### Detailed technical breakdown

**Step 1: Distance hurts big static files, so cache them at the edge**

1. Web apps serve large static files that are **written once and rarely modified**. For distant users, fetching them across **cross-ocean links** from the origin is slow.
2. **CDN:** a network of geographically distributed **edge servers** near users that cache and serve static content locally, shielding the **origin**.
3. Example: a US magazine's photos (Jordan's example is a swimsuit issue) cached on **US and Canadian** edge servers, so Canadian readers load them from local nodes instead of crossing the border to US origin servers.
4. Next question: how do files get **onto** edge nodes?

**Step 2: Push CDNs for predictable releases**

1. **Broken (wait for requests):** the first request for new, time-sensitive content would **miss** and be slow.
2. **Push CDN:** admins **upload content to edge nodes before** users ask.
3. Example: when the **October 2023** issue is published, its photos are **pre-loaded to every edge node**, so the first readers get sub-millisecond hits.
4. **Broken:** it fails when content is **huge and popularity is unpredictable** (millions of user uploads), or when users request **older** catalogue items that weren't pushed. It also wastes edge storage on content nobody reads.

**Step 3: Pull CDNs for user-generated content**

1. Platforms with massive user-generated content can't predict what will go viral.
2. **Pull CDN:** on a request, the edge checks its cache. On a **miss**, it proxies to the origin over **fast data-center backbones**, serves the user, and **caches the file** for later regional requests.
3. Example: creators uploading to platforms like **YouTube or TikTok**. A user requests a new post, the local CDN misses, fetches and caches it from the origin, and every later viewer in that region is served from the edge.

```mermaid
sequenceDiagram
  participant U1 as First viewer (Canada)
  participant E as Edge node (Canada)
  participant O as Origin (US)
  participant U2 as Later viewers (Canada)
  Note over E,O: Pull CDN
  U1->>E: GET /video123
  E->>O: miss: fetch over backbone
  O-->>E: video123
  E-->>U1: video123 (slow once)
  U2->>E: GET /video123
  E-->>U2: hit (fast, local)
  Note over E,O: Push CDN: origin uploads to E before anyone asks
```

Pull pays one miss per region per file. Push pays storage for files that may never be read.

### Trade-offs, bottlenecks & solutions

| Strategy | First request | Edge storage | Best for |
| --- | --- | --- | --- |
| No CDN | Slow (cross-ocean) | (none) | Small, local audiences |
| Push CDN | Fast (pre-loaded) | Wasted on unread content | Scheduled, predictable launches |
| Pull CDN | One miss per region | Only what's requested | Huge, unpredictable user-generated content |

### Beyond the lecture

- *Addition:* Control freshness with **Cache-Control headers / TTLs** and **versioned file names** (`app.3f9a.js`). Avoid relying on purges for routine updates.
- *Addition:* A **multi-tier CDN** (edge, then regional "origin shield", then origin) prevents thousands of edges from stampeding the origin on a miss.
- *Addition:* Modern CDNs (Cloudflare, CloudFront, Fastly, Akamai) also terminate TLS, absorb DDoS attacks and run edge compute. The origin behind them is usually an object store (L56).

**Key terms:** CDN · static content · edge server · origin server · push CDN · pull CDN · cache miss · origin shielding

## 56. What Are Object Stores Used For? \[S3\]

[Watch L56](https://www.youtube.com/watch?v=0lO2zEHFoh4) · 8:06

Object stores (S3, GCS, Azure Blob) separate storage from compute, so storage is cheap, effectively unlimited and needs no management. They are the source of truth behind CDNs and the home of data lakes, and the cost is shipping data over the network to compute when you process it.

### Core concepts & architectural goals

- **A durable source of truth** for static media that CDNs cache.
- **Decouple storage from compute**, so you don't pay for idle CPUs and GPUs.
- **Data lakes:** dump raw, unstructured data cheaply and process it later.
- **Accept network transfer** for batch jobs in exchange for cost savings.

### Detailed technical breakdown

**Step 1: CDNs need a source of truth, and HDFS is costly**

1. **CDNs** (L55) are temporary caches, so the **master copies** of static content (videos, photos, logs) need a permanent home.
2. **Broken (HDFS, L37):**
   - **Operational pain:** adding physical servers or EC2 instances by hand as data grows.
   - **Expensive:** compute and storage **scale together** on every server.
   - A batch job touching **10% of the files** leaves the other **90% of machines idle**, wasting the expensive **CPUs and GPUs** attached to those drives.
3. Example: an **ML batch job** reading 10% of the data blocks while the rest of the cluster's GPUs sit unused.

**Step 2: Object stores decouple storage from compute (data lakes)**

1. **Broken:** forcing compute to scale with disk makes plain storage up to **10× more expensive** than necessary.
2. **Object stores (AWS S3, Google Cloud Storage, Azure Blob Storage):** storage separate from compute. They offer **virtually infinite, cheap, auto-scaling** capacity, with **no node management** and **no capacity planning**.
3. **Data lake vs. data warehouse:**
   - **Data lake:** a central, **schema-less** repository for raw files (logs, images, metrics).
   - **Data warehouse:** structured, **predefined schemas** in column-oriented tables (L14).
4. Example: a **Databricks** comparison found S3 storage costs about **1/10th** of the same data on a dedicated Hadoop cluster. Teams dump raw logs, images and telemetry into an **S3 data lake** for others to query later.

**Step 3: Computing over object stores**

1. **Broken:** object stores prioritise cheap capacity and have **no co-located compute** for heavy jobs.
2. **Fix:** **export data over the network** into a separate compute cluster (**Spark** or Hadoop, L41) for batch jobs.
3. **Trade-off:** moving petabytes over the network is slower than HDFS's local disk reads. Companies accept it because batch jobs are **not latency-sensitive** (they run for hours or overnight), and the cost savings are huge.

```mermaid
flowchart LR
  Up["Uploads / logs / telemetry"] --> S3[("Object store (S3)<br/>cheap, auto-scaling<br/>data lake + media origin")]
  S3 -->|origin for| CDN["CDN edges (L55)"]
  S3 -->|network read when needed| SP["Spark cluster<br/>spun up for the job"]
  SP -->|results| S3
  SP -.->|curated tables| WH[("Data warehouse<br/>schema + columns")]
```

Storage stays put and cheap. Compute is rented only while a job runs.

### Trade-offs, bottlenecks & solutions

| Concern | HDFS (coupled) | Object store (decoupled) |
| --- | --- | --- |
| Cost | High: buy CPUs/GPUs with every disk | About 1/10th per the lecture's Databricks figure |
| Scaling | Manual: add nodes | Automatic, effectively infinite |
| Batch performance | Data locality: local disk reads | Network transfer to compute |
| Idle resources | 90% idle when a job touches 10% | Pay for compute only while running |
| Role | Storage + compute | CDN origin, data lake, backups |

### Beyond the lecture

- *Addition:* Object stores are **key-to-blob** stores. There is no in-place update (you rewrite the object), but they have **very high durability** (S3 advertises eleven 9s), versioning and lifecycle rules to move cold data to cheaper tiers (Glacier).
- *Addition:* Common upload pattern: the client gets a **pre-signed URL** from your API and uploads **directly to S3**, so big files never pass through your app servers. Use **multipart upload** for large files.
- *Addition:* "Lakehouse" table formats (**Delta Lake, Apache Iceberg, Hudi**) add ACID transactions and schemas on top of Parquet files in S3, blurring the line between lake and warehouse.

**Key terms:** object store · S3 / GCS / Azure Blob · decoupled storage and compute · data lake · data warehouse · data locality vs. network transfer · pre-signed URL (addition) · lakehouse (addition)

## 57. Load Balancing - The Right Way To Do It

[Watch L57](https://www.youtube.com/watch?v=PERKHUJYotM) · 10:19

Load balancers spread traffic across horizontally scaled servers at every tier. Use simple policies for stateless services, consistent hashing when servers hold local caches, and redundant balancer pairs so the balancer isn't the single point of failure.

### Core concepts & architectural goals

- **Scale out, not up:** horizontal scaling on commodity hardware.
- **No server overloaded or starved.**
- **Preserve cache affinity** where servers hold state.
- **High availability of the balancer itself.**

### Detailed technical breakdown

**Step 1: Scale out, and put balancers between tiers**

1. As traffic grows, one server or database node gets overwhelmed.
2. **Broken (vertical scaling):** a faster CPU or more RAM works at first, then hits **physical limits** and becomes **astronomically expensive**.
3. **Fix: horizontal scaling** across identical commodity nodes, with a **load balancer** distributing work so no node is overloaded or idle.
4. **Placement:** between **clients and app servers**, between **app servers and caches**, and between **caches and databases**.

**Step 2: Routing policies**

1. **Broken (unguided forwarding):** servers differ in hardware and current workload, so naive routing overloads some machines.
2. Policies:
   - **Round-robin:** cycle requests across nodes 1, 2, 3, and so on.
   - **Weighted round-robin:** weight by capacity, e.g. send **2 requests** to a server that's **2× as powerful** for every 1 sent to a standard one.
   - **Lowest response time:** the balancer tracks each server's **running average latency** and picks the fastest.
   - **Layer 4 vs. layer 7:**
     - **L4** routes at the transport level (IP and TCP port) without reading the payload, so it's **faster**.
     - **L7** inspects full **HTTP** content and headers for smarter routing, which is **more flexible but slightly slower**.
3. **Broken for server-local caches:** round-robin or random routing sends the same user to different servers each time, so **hit rates collapse** (L51).

**Step 3: Sticky routing with consistent hashing**

1. **Broken (`hash(user_id) % N`):** it keeps a user on one server, but **adding or removing a server** (N becomes N+1 or N-1) remaps **nearly 100% of keys**, wiping cached state across the whole cluster.
2. **Fix: consistent hashing.** Map servers and keys onto a **virtual 360° hash ring**, where each key goes to the **next server clockwise** (L27).
3. Example: **adding server 4** between server 3 and server 1. Only the small slice of keys between server 3 and server 4 moves to server 4. Every other key stays where it was, so cluster-wide hit rates survive.

**Step 4: Don't let the balancer be the single point of failure**

1. **Broken:** a single load balancer in front of a cluster is a **single point of failure**. If it crashes, the whole backend is unreachable.
2. **Active-active:** several balancers handle traffic **concurrently**, which adds throughput and removes the single node. The trade-off is that they must **split or sync** any local state.
3. **Active-passive:** one active balancer plus a **standby** watching heartbeats through a coordination service (e.g. **ZooKeeper**, L31). If the active dies, ZooKeeper detects it and the passive **takes over the traffic (the IP)** seamlessly.

```mermaid
flowchart TB
  C[Clients] --> LBA["LB active"]
  C -.failover.-> LBP["LB passive<br/>heartbeat via ZooKeeper"]
  LBA -->|"consistent hash(user_id)"| A1[App 1 + local cache] & A2[App 2 + local cache] & A3[App 3 + local cache]
  A1 & A2 & A3 --> LB2["LB (cache tier)"] --> RC[(Cache nodes)]
  RC --> LB3["LB (DB tier)"] --> DB[(DB replicas)]
```

Balancers sit at every hop, and the front pair fails over through a coordination service.

### Trade-offs, bottlenecks & solutions

| Policy / setup | Strength | Weakness |
| --- | --- | --- |
| Round-robin | Simple, even request count | Ignores server capacity and load |
| Weighted round-robin | Accounts for bigger machines | Static weights |
| Lowest response time | Adapts to live load | Needs latency tracking on the balancer |
| Layer 4 | Fast; no payload parsing | Can't route by URL, header or cookie |
| Layer 7 | Content-aware routing | Slower; terminates HTTP/TLS |
| `hash % N` sticky | Cache affinity | Resizing remaps almost everything |
| Consistent hashing | Cache affinity; minimal remap on resize | Hot keys still unbalanced |
| Active-active | Throughput, no single point of failure | State sync between balancers |
| Active-passive | Simple failover | Standby sits idle; failover delay |

### Beyond the lecture

- *Addition:* Also common: **least connections** (good for long-lived connections such as WebSockets, L59), **health checks** to remove dead backends, and **connection draining** during deploys.
- *Addition:* Real stack: **DNS / Anycast**, then a **cloud L4 balancer** (AWS NLB), then **L7 proxies** (ALB, NGINX, Envoy), then services. Inside microservice meshes, client-side load balancing is common.
- *Addition:* Active-passive balancers typically share a **floating / virtual IP** (VRRP / keepalived). That's the "takes over the IP" mechanism.

**Key terms:** horizontal vs. vertical scaling · load balancer · round-robin / weighted · lowest response time · layer 4 vs. layer 7 · sticky routing · consistent hashing · active-active / active-passive · health check (addition)

## 58. TCP vs. UDP in 12 minutes

[Watch L58](https://www.youtube.com/watch?v=hPSsPCNxta4) · 11:42

UDP fires packets with no guarantees, which gives the lowest latency. TCP builds a reliable, ordered stream with a handshake, sequence numbers, retries with backoff, flow control and AIMD congestion control.

### Core concepts & architectural goals

- **Transport over IP:** how packets are formatted, sent and confirmed.
- **Latency vs. reliability** is the core choice.
- **Protect the receiver** (flow control) and **the network** (congestion control).

### Detailed technical breakdown

**Step 1: UDP, just send packets**

1. IP addresses route packets between nodes, but raw transmission needs a protocol for formatting and confirmation.
2. **UDP (User Datagram Protocol):** bare-bones and low-overhead. It sends packets straight to a target IP.
   - **Checksums** in headers detect bit corruption.
   - **Multicast:** one packet to many destinations at once.
3. **Broken:** **zero guarantees**. There is no delivery tracking, no ordering, no retries for dropped packets, and no rate limit, so a sender can flood the network.

**Step 2: TCP, a reliable two-way connection**

1. **Broken (UDP):** web apps and file transfers can't tolerate lost or out-of-order packets.
2. **TCP (Transmission Control Protocol):** a reliable, bidirectional connection.
3. **Three-way handshake:**
   1. Sender sends **SYN** with an initial sequence number **x** (e.g. **100**).
   2. Receiver replies **ACK x+1** plus its own **SYN y**.
   3. Sender replies **ACK y+1**.
4. **Sequence numbers and retries:**
   - Every data packet carries a sequence number. If the receiver gets **A** but misses **A+1**, its ACKs keep asking for **A+1**, so the sender **retransmits** it.
   - If a packet vanishes with **no ACK at all**, the sender's **timer expires** and it retransmits, using **exponential backoff** (e.g. **5 s, 10 s, 20 s**) so it doesn't spam a broken or unreachable node.

**Step 3: Don't overwhelm the receiver or the network**

1. **Broken:** blind retries can overflow the **receiver's memory buffer** or saturate **intermediate routers**.
2. **Flow control (protects the receiver):** the receiver **advertises free buffer space**. Example: a buffer of **10** with **2** in flight leaves room for **8**. The sender limits in-flight data to that.
3. **Congestion control (protects the network): AIMD**, additive increase multiplicative decrease.
   - While ACKs succeed, grow the window by **+1**.
   - On loss or congestion, **halve** it (**÷2**) to relieve the network immediately.

```mermaid
sequenceDiagram
  participant S as Sender
  participant R as Receiver
  S->>R: SYN (seq=100)
  R-->>S: SYN (seq=300), ACK 101
  S->>R: ACK 301
  Note over S,R: Connection open
  S->>R: data seq 101
  S--xR: data seq 102 (lost)
  S->>R: data seq 103
  R-->>S: ACK 102 (still expecting 102)
  S->>R: retransmit seq 102
  R-->>S: ACK 104 (window = rwnd advertised)
```

The handshake sets up sequence numbers. Repeated ACKs for the same number tell the sender exactly what to resend.

### Trade-offs, bottlenecks & solutions

| Concern | UDP | TCP |
| --- | --- | --- |
| Setup | None | 3-way handshake (1 RTT) |
| Delivery | Not guaranteed | Guaranteed via ACKs and retransmits |
| Ordering | None | In order via sequence numbers |
| Receiver protection | None | Flow control (advertised window) |
| Network protection | None | AIMD congestion control |
| Latency | Lowest | Higher; head-of-line blocking on loss |
| Use when | Video calls, live prices, games: a late packet is useless | Web pages, APIs, file transfers: every byte matters |

### Beyond the lecture

- *Addition:* **QUIC / HTTP/3** runs over UDP but rebuilds reliability, ordering per stream, and congestion control in user space. It avoids TCP's head-of-line blocking across streams and combines the transport and TLS handshakes.
- *Addition:* Apps on UDP often add their own lightweight reliability where needed (e.g. game state snapshots, WebRTC's NACKs and FEC).
- *Addition:* Real TCP congestion control (CUBIC, BBR) builds on AIMD with **slow start**: the window grows exponentially until the first loss, then linearly.

**Key terms:** UDP · TCP · checksum · multicast · three-way handshake (SYN, SYN-ACK, ACK) · sequence numbers / ACKs · retransmission · exponential backoff · flow control · congestion control (AIMD) · QUIC (addition)

## 59. Long Polling, Websockets, Server Sent Events - Who Wins?

[Watch L59](https://www.youtube.com/watch?v=fIwOd4PToAY) · 11:17

To push updates to clients: long polling is the compatible fallback, WebSockets are the full-duplex choice for interactive apps, and server-sent events are the lightweight one-way choice. SSE has built-in reconnects that need random jitter to avoid a thundering herd.

### Core concepts & architectural goals

- **Server push over a client-initiated protocol (HTTP).**
- **Minimise wasted requests, headers and connection setup.**
- **Match the direction:** two-way vs. server-to-client only.
- **Recover from disconnects** without knocking the server over.

### Detailed technical breakdown

**Step 1: HTTP is client-initiated, and short polling wastes effort**

1. HTTP is request-response. Real-time apps (**chat, stock trading, notifications**) need the server to push updates the moment they happen.
2. **Short polling:** the client asks at fixed intervals (e.g. **every 4 seconds**).
3. Example: checking your phone every **2 minutes** after a date who's ghosting you. That burns battery, bandwidth and server processing on **empty responses**.

**Step 2: Long polling**

1. **Long polling:** the client opens a request, and the server **holds it open** until new data arrives (or a timeout). It responds, closes the connection, and the client **immediately** opens a new long poll.
2. **Pros:** essentially one-way (server to client) delivery, and **well supported** across browsers.
3. **Broken:** constantly tearing down and reopening HTTP requests means **repeated header overhead**, and the server keeps **allocating connections**.

**Step 3: WebSockets**

1. **WebSockets:** after an initial **HTTP handshake**, the connection is **upgraded** to a **persistent, full-duplex** (bidirectional) TCP stream. Both sides send freely with **minimal frame overhead**.
2. **Broken:**
   - Holding persistent connections for **rarely updated** streams (e.g. data once every **20 minutes**) wastes server RAM and connection slots.
   - **No automatic reconnect:** if a network partition drops the connection, the **client must implement recovery** itself.

**Step 4: Server-sent events, plus jitter**

1. **Broken (WebSockets):** apps that only need server-to-client updates don't need bidirectional complexity, and they want built-in reconnection.
2. **SSE:** a **persistent, one-way HTTP stream** from server to client, with **automatic browser reconnection** built in.
3. **New risk: thundering herd.** If a server crashes at **T12** and reboots at **T15**, **hundreds** of dropped SSE clients reconnect **simultaneously** at T15, flood it, and crash it again.
4. **Fix: random jitter.** Clients add a **random delay** to their reconnect timer (e.g. **0 to 5 seconds**), spreading the reconnects out, the same idea as Raft's randomized timeouts (L29).

```mermaid
sequenceDiagram
  participant C as Client
  participant S as Server
  Note over C,S: Short polling
  C->>S: anything new?
  S-->>C: no
  C->>S: anything new? (4 s later)
  S-->>C: no
  Note over C,S: Long polling
  C->>S: anything new?
  S-->>C: (held open...) yes: data
  C->>S: next long poll immediately
  Note over C,S: WebSocket
  C->>S: HTTP Upgrade
  S-->>C: 101 Switching Protocols
  C-)S: message
  S-)C: message
  Note over C,S: SSE
  C->>S: GET /events
  S-)C: event 1
  S-)C: event 2 (auto-reconnect with jitter on drop)
```

Each option keeps the channel open a little longer than the one before.

### Trade-offs, bottlenecks & solutions

| Technique | Direction | Overhead | Reconnect | Best for |
| --- | --- | --- | --- | --- |
| Short polling | Client pulls | Many empty requests | n/a | Rare, non-urgent updates |
| Long polling | Server to client (per request) | Headers + new request per message | Client re-polls | Compatibility fallback |
| WebSockets | Bidirectional | Lowest per message; persistent connection | Custom client logic | Chat, multiplayer games, collaboration |
| Server-sent events | Server to client | Low; persistent HTTP | Built in (add jitter) | News tickers, notifications, live scores |

### Beyond the lecture

- *Addition:* Persistent connections make servers **stateful**, so scaling them needs sticky routing, often **least-connections** balancing (L57), and a pub/sub backbone (Redis or Kafka) to deliver a message to whichever server holds the user's socket.
- *Addition:* Jitter belongs in **every** retry path (API retries, cache refresh, reconnects), not just SSE. Pair it with exponential backoff (L58).
- *Addition:* For mobile apps, background delivery uses **push notifications** (APNs/FCM) rather than holding sockets open.

**Key terms:** short polling · long polling · WebSockets (HTTP upgrade, full duplex) · server-sent events · auto-reconnect · thundering herd · random jitter

## 60. Monolith Vs. Microservices + Docker + Kubernetes

[Watch L60](https://www.youtube.com/watch?v=kDHb99gTByU) · 10:22

Start with a monolith for simplicity. Split into microservices when independent scaling and fault isolation matter, package them with Docker, and let Kubernetes keep the cluster in its desired state.

### Core concepts & architectural goals

- **Simplicity early, flexibility at scale.**
- **Fault isolation:** one feature's bug shouldn't crash everything.
- **Targeted scaling:** give resources only to the hot components.
- **Standardised environments** and **self-healing orchestration.**

### Detailed technical breakdown

**Step 1: Start with a monolith**

1. New apps usually ship every feature in **one codebase and one binary**, a **monolith**. Instagram's example: file uploads, follows, ad delivery, third-party integrations and analytics, all together.
2. **Pros:** a single repo, simple dependency management, straightforward testing, and low operational overhead for small teams.
3. **Broken at scale:**
   - **Global failure propagation:** a bug in one feature or dependency chain can crash the whole binary (a "**Sev 2**" incident).
   - **Inflexible scaling:** if **photo uploads get 100×** the traffic of follows, scaling means deploying more **complete** binaries, duplicating unneeded services and wasting CPU and RAM.

**Step 2: Split into microservices**

1. **Microservices:** break functionality into **independent, loosely coupled services** that talk over network APIs (**HTTP/REST or gRPC**). Each is deployed and scaled to its own workload.
2. **Broken:** dozens of services bring **operational complexity**. They use different languages, operating systems and dependency versions, and hand-installing and configuring each host becomes unmanageable.

**Step 3: Package with Docker**

1. **Broken (bare metal or VMs):**
   - Manual dependency installs across hosts are error-prone.
   - **Virtual machines** pre-allocate fixed CPU and RAM and each run a **full guest OS** (hypervisor overhead).
2. **Docker containers:** package code plus **all its dependencies** into an isolated image. Containers **share the host OS kernel** and use CPU and RAM **dynamically**, with no hypervisor overhead.
3. **Broken (Docker alone):** it standardises one container, but doesn't **orchestrate** the cluster. It doesn't decide which host runs a new container, detect crashed hosts, or balance replicas.

**Step 4: Orchestrate with Kubernetes**

1. **Broken:** placing, monitoring and restarting containers by hand across **hundreds** of hosts is impossible.
2. **Kubernetes** enforces a user-declared **desired state** (e.g. N replicas of service X) across the cluster.
3. **Architecture:**
   - **Control plane** backed by **etcd**, a distributed consensus store using Raft (L29 to L31), tracks cluster state and health.
   - **kubelet** agents on worker hosts talk to the control plane.
   - Workers run **pods**, groups of containers.
4. **Self-healing:** when a pod or host crashes, the control plane sees the change in state and **reschedules replacement pods** on healthy hosts to restore the desired state.
5. Jordan's closing advice: **Donald Knuth's principle**, "premature optimization" should be avoided. Don't split into microservices before scale warrants it.

```mermaid
flowchart TB
  subgraph CP["Control plane"]
    API[API server] --- ETCD[(etcd<br/>Raft consensus<br/>desired + actual state)]
    API --- SCH[Scheduler / controllers]
  end
  subgraph W1["Worker host 1"]
    K1[kubelet] --> P1["Pod: uploads x3"]
  end
  subgraph W2["Worker host 2"]
    K2[kubelet] --> P2["Pod: uploads x2"]
    K2 --> P3["Pod: follows x1"]
  end
  API <--> K1
  API <--> K2
  X["Host crash"] -.reschedule pods to healthy hosts.-> SCH
```

The control plane compares desired and actual state in etcd and keeps rescheduling pods until they match.

### Trade-offs, bottlenecks & solutions

| Stage | Solves | Introduces |
| --- | --- | --- |
| Monolith | Simplicity, easy testing, one deploy | Whole-app crashes; scale everything together |
| Microservices | Independent scaling, fault isolation, team autonomy | Network calls, distributed failures, ops complexity |
| Docker | Consistent environments; lighter than VMs | No placement, healing or scaling across hosts |
| Kubernetes | Placement, self-healing, desired-state scaling | Steep operational learning curve; control-plane management |

### Beyond the lecture

- *Addition:* A useful middle step is the **modular monolith**: one deployable with strict internal module boundaries. You can extract services later along the same lines.
- *Addition:* Microservices force the distributed-data problems from this course onto you: no cross-service ACID, so use **sagas and outbox (L26, L42)**, plus service discovery, retries with **backoff and jitter (L58, L59)**, timeouts and circuit breakers.
- *Addition:* The usual rule of thumb: split along **business capabilities and team boundaries** (Conway's law), and give each service **its own database**. Shared databases recreate the monolith's coupling.

**Key terms:** monolith · microservices · independent scaling · fault isolation · Docker container vs. VM · Kubernetes · desired state · control plane + etcd · kubelet · pod · self-healing · premature optimization
