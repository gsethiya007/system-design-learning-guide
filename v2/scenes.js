// Concept animations, keyed to a lecture and the step they follow.
// send: [from, to, label, tone, order]  (order staggers packets inside a frame)
import { ring } from './anim.js';

const box = (x, y, label, o = {}) => ({ x, y, label, ...o });
const db = (x, y, label, o = {}) => ({ x, y, label, kind: 'db', ...o });
const list = (x, y, label, o = {}) => ({ x, y, label, kind: 'list', ...o });
const circ = (x, y, label, o = {}) => ({ x, y, label, kind: 'circle', ...o });
const txt = (x, y, label, o = {}) => ({ x, y, label, kind: 'text', ...o });

export const SCENES = [
  {
    id: 'l1', lec: 1, step: 2, title: 'Stateless app servers share one database',
    nodes: { c1: box(70, 90, 'Client', { w: 90 }), c2: box(70, 220, 'Client', { w: 90 }), lb: box(210, 155, 'Load\nbalancer', { w: 100, h: 56 }),
      a1: box(380, 60, 'App A'), a2: box(380, 155, 'App B'), a3: box(380, 250, 'App C'), db: db(580, 155, 'Database') },
    links: [['c1', 'lb'], ['c2', 'lb'], ['lb', 'a1'], ['lb', 'a2'], ['lb', 'a3'], ['a1', 'db'], ['a2', 'db'], ['a3', 'db']],
    frames: [
      { cap: 'A client asks for its profile. The load balancer can send the request to any app server.', send: [['c1', 'lb', 'GET /me', 'pk', 0], ['lb', 'a2', 'GET /me', 'pk', 1]] },
      { cap: 'App servers keep no user data (they are stateless), so App B asks the database.', send: [['a2', 'db', 'query', 'pk', 0], ['db', 'a2', 'row', 'ok', 1]], hl: ['a2'] },
      { cap: 'The next request lands on App C and gets the same answer: the database is the single source of truth.', send: [['c2', 'lb', 'GET /me', 'pk', 0], ['lb', 'a3', '', 'pk', 1], ['a3', 'db', 'query', 'pk', 2], ['db', 'a3', 'row', 'ok', 3]] },
      { cap: 'But every request now hits one database. It becomes the bottleneck.', send: [['a1', 'db', 'q', 'pk', 0], ['a2', 'db', 'q', 'pk', 0], ['a3', 'db', 'q', 'pk', 0]], tone: { db: 'amber' }, hl: ['db'] },
      { cap: 'It is also a single point of failure. If it dies, everything is down. The rest of the course takes this box apart.', set: { db: 'Database\n✕ down' }, tone: { db: 'red' } },
    ],
  },
  {
    id: 'l3', lec: 3, step: 1, title: 'Hash index: an append-only log plus an in-memory map',
    nodes: { cl: box(80, 150, 'Client', { w: 90 }), map: list(300, 160, 'key → offset', { head: 'Hash map (RAM)', w: 170, h: 120 }), log: list(560, 160, '(empty)', { head: 'Log file (disk)', w: 170, h: 120 }) },
    frames: [
      { cap: 'Write a=1: append it to the end of the log. Sequential appends are fast.', send: [['cl', 'log', 'set a=1', 'pk', 0]], set: { log: '0: a=1' } },
      { cap: 'Remember where it went: the in-memory map now says a → offset 0.', set: { map: 'key → offset\na → 0' }, hl: ['map'] },
      { cap: 'Write b=7, then a=4. The log only grows; the map points a at its newest offset.', send: [['cl', 'log', 'set b=7', 'pk', 0], ['cl', 'log', 'set a=4', 'pk', 1]], set: { log: '0: a=1\n1: b=7\n2: a=4', map: 'key → offset\na → 2\nb → 1' } },
      { cap: 'Read a: one RAM lookup gives offset 2, then a single disk seek returns the value.', send: [['cl', 'map', 'get a', 'pk', 0], ['map', 'log', 'seek 2', 'pk', 1], ['log', 'cl', 'a=4', 'ok', 2]], hl: ['log'] },
      { cap: 'The catch: every key must fit in RAM, and a range query ("keys a to m") has to check everything.', tone: { map: 'amber' }, hl: ['map'] },
    ],
  },
  {
    id: 'l4', lec: 4, step: 2, title: 'B-tree lookup and page split',
    nodes: { root: box(340, 60, 'Root: 10 | 20', { w: 170 }), l1: box(120, 200, '3 · 7', { w: 110 }), l2: box(340, 200, '12 · 15 · 18', { w: 150 }), l3: box(560, 200, '25 · 30', { w: 110 }),
      l2b: box(445, 200, '16 · 18', { w: 100, hidden: true }), wal: list(590, 75, 'WAL\nsplit page 7', { w: 140, h: 60, hidden: true }) },
    links: [['root', 'l1'], ['root', 'l2'], ['root', 'l3']],
    frames: [
      { cap: 'Find 15: start at the root page. 15 is between 10 and 20, so follow the middle pointer.', hl: ['root'], send: [['root', 'l2', 'find 15', 'pk', 0]] },
      { cap: 'Each level costs one page read. Pages hold hundreds of keys, so a billion keys need only about 4 levels.', hl: ['l2'], tone: { l2: 'green' } },
      { cap: 'Insert 16: it belongs in the middle leaf, but that page is full.', tone: { l2: 'red' }, set: { l2: '12 · 15 · 16 · 18' }, send: [['root', 'l2', 'insert 16', 'pk', 0]] },
      { cap: 'Split: the page becomes two half-full pages, and the middle key 16 moves up into the parent.', move: { l2: [300, 200] }, set: { l2: '12 · 15', root: 'Root: 10 | 16 | 20' }, tone: { l2: 'base' }, show: ['l2b'], link: [['root', 'l2b']] },
      { cap: 'The split is logged to the write-ahead log first, so a crash halfway through can be repaired.', show: ['wal'], hl: ['wal'] },
    ],
  },
  {
    id: 'l5', lec: 5, step: 3, title: 'LSM tree: memtable, flush, read, compaction', h: 290,
    nodes: { cl: box(70, 70, 'Client', { w: 90 }), wal: box(250, 60, 'WAL (disk)', { w: 130, tone: 'gray' }), mem: list(250, 185, '—', { head: 'Memtable (RAM, sorted)', w: 170, h: 70 }),
      s1: list(530, 95, 'a=5  b=2  c=1', { head: 'SSTable 1', w: 180, h: 46, hidden: true }), s2: list(530, 200, 'a=9  b=✝', { head: 'SSTable 2 (newer)', w: 180, h: 46, hidden: true }),
      s3: list(530, 150, 'a=9  c=1', { head: 'SSTable (compacted)', w: 180, h: 46, hidden: true }) },
    frames: [
      { cap: 'A write goes to the WAL (for crash safety) and into the in-memory memtable, which keeps keys sorted.', send: [['cl', 'wal', 'put c=1', 'pk', 0], ['cl', 'mem', 'put c=1', 'pk', 0]], set: { mem: 'c=1' } },
      { cap: 'More writes arrive. The memtable stays sorted: a, b, c.', send: [['cl', 'mem', 'put a=5', 'pk', 0], ['cl', 'mem', 'put b=2', 'pk', 1]], set: { mem: 'a=5  b=2  c=1' } },
      { cap: 'Memtable full: flush it to disk as an immutable, sorted SSTable, then start a fresh memtable.', show: ['s1'], send: [['mem', 's1', 'flush', 'amber', 0]], set: { mem: '—' } },
      { cap: 'Later, a=9 and a delete of b (a tombstone ✝) flush to a newer SSTable. Old files are never edited.', send: [['cl', 'mem', 'put a=9', 'pk', 0], ['cl', 'mem', 'del b', 'pk', 1], ['mem', 's2', 'flush', 'amber', 2]], show: ['s2'] },
      { cap: 'Read a: check the memtable, then SSTables from newest to oldest. The first hit, a=9, wins.', send: [['cl', 'mem', 'get a', 'pk', 0], ['mem', 's2', 'miss → next', 'pk', 1], ['s2', 'cl', 'a=9', 'ok', 2]], hl: ['s2'] },
      { cap: 'Compaction merges SSTables in the background, keeping only the newest values and dropping deleted keys.', hide: ['s1', 's2'], show: ['s3'], tone: { s3: 'green' } },
    ],
  },
  {
    id: 'l8', lec: 8, step: 2, title: 'Read committed: no dirty reads, no dirty writes',
    nodes: { t1: box(100, 60, 'Txn 1'), t3: box(100, 150, 'Txn 3', { w: 150, hidden: true }), t2: box(100, 245, 'Txn 2'), row: list(450, 150, 'committed: 100', { head: 'Row: balance', w: 190, h: 76 }) },
    frames: [
      { cap: 'Txn 1 changes the balance to 50 but has not committed yet.', send: [['t1', 'row', 'set 50', 'pk', 0]], set: { row: 'committed: 100\npending (T1): 50' }, tone: { row: 'amber' } },
      { cap: 'Txn 2 reads the balance. It gets the last committed value, 100, never the uncommitted 50.', send: [['t2', 'row', 'read', 'pk', 0], ['row', 't2', '100', 'ok', 1]] },
      { cap: 'Txn 3 also wants to write. Txn 1 holds the row lock, so Txn 3 waits. No dirty writes.', show: ['t3'], send: [['t3', 'row', 'set 70', 'pk', 0]], set: { t3: 'Txn 3 (waiting)' }, tone: { t3: 'amber' } },
      { cap: 'Txn 1 commits. Everyone now sees 50, and the lock passes to Txn 3.', send: [['t1', 'row', 'commit', 'ok', 0]], set: { row: 'committed: 50', t3: 'Txn 3 (has lock)' }, tone: { row: 'green', t3: 'base' } },
    ],
  },
  {
    id: 'l9', lec: 9, step: 2, title: 'Snapshot isolation with multi-version rows',
    nodes: { rd: box(110, 75, 'Long read\n(snapshot @ txn 10)', { w: 170, h: 56 }), wr: box(110, 230, 'Writer (txn 12)', { w: 170 }),
      a: list(470, 80, 'v5: 500', { head: 'Account A', w: 170, h: 60 }), b: list(470, 225, 'v5: 500', { head: 'Account B', w: 170, h: 60 }) },
    frames: [
      { cap: 'A long analytics query starts at txn 10 and reads Account A: 500.', send: [['rd', 'a', 'read @10', 'pk', 0], ['a', 'rd', '500', 'ok', 1]] },
      { cap: 'Meanwhile txn 12 moves 100 from B to A. Each row gets a new version; the old versions are kept.', send: [['wr', 'a', '+100', 'pk', 0], ['wr', 'b', '−100', 'pk', 0]], set: { a: 'v5: 500\nv12: 600', b: 'v5: 500\nv12: 400' }, hl: ['a', 'b'] },
      { cap: 'Now the query reads Account B. It ignores versions newer than txn 10, so it still sees 500.', send: [['rd', 'b', 'read @10', 'pk', 0], ['b', 'rd', '500 (v5)', 'ok', 1]] },
      { cap: 'Total = 1000, a consistent snapshot. Without versions it would have summed 500 + 400 = 900 (read skew).', tone: { rd: 'green' } },
    ],
  },
  {
    id: 'l10', lec: 10, step: 1, title: 'Write skew: two doctors go off call',
    nodes: { al: box(100, 80, 'Alice'), bo: box(100, 225, 'Bob'), db: list(480, 150, 'Alice ✓\nBob ✓', { head: 'On call (rule: at least 1)', w: 190, h: 80 }) },
    frames: [
      { cap: 'Rule: at least one doctor must stay on call. Alice and Bob both feel sick at the same moment.', hl: ['al', 'bo'] },
      { cap: 'Each transaction checks: "2 are on call, so I can leave." Both reads see 2.', send: [['al', 'db', 'count?', 'pk', 0], ['bo', 'db', 'count?', 'pk', 0], ['db', 'al', '2', 'ok', 1], ['db', 'bo', '2', 'ok', 1]] },
      { cap: 'Each updates a different row, so no write-write conflict is detected.', send: [['al', 'db', 'Alice off', 'pk', 0], ['bo', 'db', 'Bob off', 'pk', 0]], set: { db: 'Alice ✗\nBob ✗' } },
      { cap: 'Both commit, and nobody is on call. That is write skew. Fix: lock the rows you read (SELECT … FOR UPDATE) or use serializable isolation.', tone: { db: 'red' }, hl: ['db'] },
    ],
  },
  {
    id: 'l12', lec: 12, step: 2, title: 'Two-phase locking and a deadlock',
    nodes: { t1: box(110, 75, 'Txn 1', { w: 150 }), t2: box(110, 230, 'Txn 2', { w: 150 }), r: list(470, 150, 'locks: none', { head: 'Row X', w: 190, h: 60 }) },
    frames: [
      { cap: 'Txn 1 reads X and takes a shared (read) lock.', send: [['t1', 'r', 'S-lock', 'pk', 0]], set: { r: 'shared: T1' } },
      { cap: 'Txn 2 reads X too. Shared locks are compatible, so both hold one.', send: [['t2', 'r', 'S-lock', 'pk', 0]], set: { r: 'shared: T1, T2' } },
      { cap: 'Txn 1 now wants to write. Upgrading to an exclusive lock means waiting for T2 to release.', send: [['t1', 'r', 'X-lock?', 'amber', 0]], set: { t1: 'Txn 1: waits on T2' }, tone: { t1: 'amber' } },
      { cap: 'Txn 2 also wants to write and waits for T1. Each waits on the other: deadlock.', send: [['t2', 'r', 'X-lock?', 'amber', 0]], set: { t2: 'Txn 2: waits on T1' }, tone: { t2: 'amber', r: 'red' } },
      { cap: 'The database detects the cycle and aborts one transaction. T1 gets the exclusive lock; T2 retries later.', set: { t2: 'Txn 2: aborted', t1: 'Txn 1: writing', r: 'exclusive: T1' }, tone: { t2: 'red', t1: 'green', r: 'base' } },
    ],
  },
  {
    id: 'l14', lec: 14, step: 1, title: 'Row store vs. column store for an analytics query',
    nodes: { q: box(340, 40, 'SELECT AVG(age)', { w: 170, tone: 'blue' }),
      rows: list(175, 190, '[1 | Ann | 34 | NY]\n[2 | Bo  | 51 | SF]\n[3 | Cy  | 28 | NY]', { head: 'Row-oriented', w: 220, h: 96 }),
      cols: list(505, 190, 'age:  34  51  28\ncity: NY  SF  NY\nname: Ann Bo  Cy', { head: 'Column-oriented', w: 220, h: 96 }) },
    frames: [
      { cap: 'An analytics query needs one field (age) across millions of rows.', hl: ['q'] },
      { cap: 'Row store: every row is read in full from disk, even though only one field is needed.', send: [['q', 'rows', 'scan all rows', 'amber', 0]], tone: { rows: 'amber' } },
      { cap: 'Column store: read only the age column. Far less I/O, and runs of similar values compress very well.', send: [['q', 'cols', 'read age only', 'ok', 0]], tone: { cols: 'green', rows: 'base' }, hl: ['cols'] },
    ],
  },
  {
    id: 'l16', lec: 16, step: 3, title: 'Synchronous vs. asynchronous replication',
    nodes: { cl: box(80, 150, 'Client', { w: 90 }), ld: box(290, 150, 'Leader'), f1: box(540, 75, 'Follower 1 (sync)', { w: 170 }), f2: box(540, 230, 'Follower 2 (async)', { w: 170 }) },
    links: [['ld', 'f1', 'dash'], ['ld', 'f2', 'dash']],
    frames: [
      { cap: 'The client writes x=5 to the leader.', send: [['cl', 'ld', 'x=5', 'pk', 0]], set: { ld: 'Leader\nx=5' } },
      { cap: 'The synchronous follower must acknowledge before the leader replies.', send: [['ld', 'f1', 'x=5', 'pk', 0], ['f1', 'ld', 'ack', 'ok', 1]], set: { f1: 'Follower 1 (sync)\nx=5' } },
      { cap: 'Only now does the client get "ok". The write is on two machines, at the cost of a slower reply.', send: [['ld', 'cl', 'ok', 'ok', 0]] },
      { cap: 'The async follower receives the change later. If the leader dies before that, the follower is behind and the write can be lost.', send: [['ld', 'f2', 'x=5 (later)', 'amber', 0]], set: { f2: 'Follower 2 (async)\nx=5' }, hl: ['f2'] },
    ],
  },
  {
    id: 'l17', lec: 17, step: 1, title: 'Read-your-writes on a lagging follower',
    nodes: { u: box(90, 150, 'You', { w: 90 }), ld: box(380, 70, 'Leader', { w: 150 }), fo: box(380, 230, 'Follower (lagging)', { w: 170 }) },
    links: [['ld', 'fo', 'dash']],
    frames: [
      { cap: 'You update your bio. The write goes to the leader.', send: [['u', 'ld', 'bio="hi"', 'pk', 0]], set: { ld: 'Leader\nbio="hi"' } },
      { cap: 'You refresh. The read goes to a follower that has not caught up, so your edit seems to vanish.', send: [['u', 'fo', 'read bio', 'pk', 0], ['fo', 'u', 'bio=""', 'red', 1]], tone: { fo: 'red' } },
      { cap: 'Fix: for a short window after you write, read your own data from the leader.', send: [['u', 'ld', 'read bio', 'pk', 0], ['ld', 'u', '"hi"', 'ok', 1]], tone: { fo: 'base', ld: 'green' } },
      { cap: 'Replication catches up in the background, and follower reads are safe again.', send: [['ld', 'fo', 'bio="hi"', 'pk', 0]], set: { fo: 'Follower\nbio="hi"' } },
    ],
  },
  {
    id: 'l19', lec: 19, step: 3, title: 'Multi-leader write conflict',
    nodes: { u1: box(90, 75, 'User (US)', { w: 110 }), u2: box(90, 230, 'User (EU)', { w: 110 }), l1: box(400, 75, 'Leader US\ntitle=A', { w: 150, h: 54 }), l2: box(400, 230, 'Leader EU\ntitle=A', { w: 150, h: 54 }) },
    frames: [
      { cap: 'Each region writes to its local leader: fast, with no wait across the ocean.', send: [['u1', 'l1', 'title=B', 'pk', 0], ['u2', 'l2', 'title=C', 'pk', 0]], set: { l1: 'Leader US\ntitle=B', l2: 'Leader EU\ntitle=C' } },
      { cap: 'The leaders replicate to each other asynchronously.', send: [['l1', 'l2', 'title=B', 'amber', 0], ['l2', 'l1', 'title=C', 'amber', 0]] },
      { cap: 'Each applies the other\'s write last: the US ends with C and the EU with B. The replicas have diverged.', set: { l1: 'Leader US\ntitle=C', l2: 'Leader EU\ntitle=B' }, tone: { l1: 'red', l2: 'red' } },
      { cap: 'Last-write-wins picks the higher timestamp everywhere (C). The replicas agree again, but B is silently lost.', set: { l1: 'Leader US\ntitle=C', l2: 'Leader EU\ntitle=C' }, tone: { l1: 'green', l2: 'green' } },
    ],
  },
  {
    id: 'l21', lec: 21, step: 2, title: 'State-based CRDT: a grow-only counter',
    nodes: { a: box(160, 120, 'Node A\n{A:0, B:0}', { w: 170, h: 62 }), b: box(520, 120, 'Node B\n{A:0, B:0}', { w: 170, h: 62 }), la: txt(160, 230, 'likes from A'), lb: txt(520, 230, 'likes from B') },
    frames: [
      { cap: 'A like counter is replicated on two nodes. Each node only increments its own slot.' },
      { cap: 'Node A gets 3 likes and Node B gets 2, at the same time.', send: [['la', 'a', '+3', 'pk', 0], ['lb', 'b', '+2', 'pk', 0]], set: { a: 'Node A\n{A:3, B:0} = 3', b: 'Node B\n{A:0, B:2} = 2' } },
      { cap: 'They gossip their whole state to each other.', send: [['a', 'b', '{A:3,B:0}', 'amber', 0], ['b', 'a', '{A:0,B:2}', 'amber', 0]] },
      { cap: 'Merge = the max of each slot. Both reach {A:3, B:2} = 5 in any order, with no conflict to resolve.', set: { a: 'Node A\n{A:3, B:2} = 5', b: 'Node B\n{A:3, B:2} = 5' }, tone: { a: 'green', b: 'green' } },
    ],
  },
  {
    id: 'l23', lec: 23, step: 1, title: 'Quorum: W + R > N guarantees overlap',
    nodes: { w: box(80, 60, 'Writer', { w: 100 }), r: box(80, 245, 'Reader', { w: 100 }),
      n1: circ(250, 150, 'v1'), n2: circ(340, 150, 'v1'), n3: circ(430, 150, 'v1'), n4: circ(520, 150, 'v1'), n5: circ(610, 150, 'v1'), t: txt(430, 95, 'N = 5 replicas') },
    frames: [
      { cap: 'N = 5 replicas each hold x at version 1.' },
      { cap: 'A write of v2 needs W = 3 acknowledgments. Nodes 1, 2 and 3 accept it.', send: [['w', 'n1', 'v2', 'pk', 0], ['w', 'n2', 'v2', 'pk', 0], ['w', 'n3', 'v2', 'pk', 0]], set: { n1: 'v2', n2: 'v2', n3: 'v2' }, tone: { n1: 'blue', n2: 'blue', n3: 'blue' } },
      { cap: 'A read with R = 3 asks nodes 3, 4 and 5.', send: [['r', 'n3', '', 'pk', 0], ['r', 'n4', '', 'pk', 0], ['r', 'n5', '', 'pk', 0]], hl: ['n3', 'n4', 'n5'] },
      { cap: 'Replies: v2, v1, v1. Because 3 + 3 > 5, at least one node (3) has the new value. The highest version wins.', send: [['n3', 'r', 'v2', 'ok', 0], ['n4', 'r', 'v1', 'gray', 0], ['n5', 'r', 'v1', 'gray', 0]], tone: { n3: 'green' } },
      { cap: 'Read repair: the reader pushes v2 to the stale nodes.', send: [['r', 'n4', 'v2', 'ok', 0], ['r', 'n5', 'v2', 'ok', 0]], set: { n4: 'v2', n5: 'v2' }, tone: { n4: 'blue', n5: 'blue' } },
    ],
  },
  {
    id: 'l25', lec: 25, step: 3, title: 'Range vs. hash partitioning',
    nodes: { src: box(90, 150, 'Today\'s\nwrites', { w: 100, h: 56 }), p1: box(470, 60, 'Shard 1: Jan–Apr', { w: 190 }), p2: box(470, 150, 'Shard 2: May–Aug', { w: 190 }), p3: box(470, 240, 'Shard 3: Sep–Dec', { w: 190 }) },
    frames: [
      { cap: 'Range partitioning by date: each shard owns a span of time.' },
      { cap: 'All of today\'s writes have neighbouring keys, so they land on one shard: a hot spot.', send: [['src', 'p3', 'Dec 7 #1', 'pk', 0], ['src', 'p3', 'Dec 7 #2', 'pk', 1], ['src', 'p3', 'Dec 7 #3', 'pk', 2]], set: { p3: 'Shard 3: Sep–Dec (HOT)' }, tone: { p3: 'red' } },
      { cap: 'Hash partitioning: each shard owns a range of hash(key). Neighbouring keys scatter evenly.', set: { p1: 'Shard 1: hash 0–33', p2: 'Shard 2: hash 34–66', p3: 'Shard 3: hash 67–99' }, tone: { p3: 'base' }, send: [['src', 'p1', 'Dec 7 #1', 'ok', 0], ['src', 'p3', 'Dec 7 #2', 'ok', 1], ['src', 'p2', 'Dec 7 #3', 'ok', 2]] },
      { cap: 'The cost: a range query ("all of December") must now ask every shard.', send: [['src', 'p1', 'Dec?', 'amber', 0], ['src', 'p2', 'Dec?', 'amber', 0], ['src', 'p3', 'Dec?', 'amber', 0]], hl: ['p1', 'p2', 'p3'] },
    ],
  },
  {
    id: 'l26', lec: 26, step: 3, title: 'Two-phase commit across two shards',
    nodes: { co: box(140, 150, 'Coordinator', { w: 170, h: 56 }), a: box(500, 70, 'Shard A', { w: 190, h: 50 }), b: box(500, 230, 'Shard B', { w: 190, h: 50 }) },
    links: [['co', 'a', 'dash nohead'], ['co', 'b', 'dash nohead']],
    frames: [
      { cap: 'A transfer touches two shards. Phase 1: the coordinator asks both to prepare.', send: [['co', 'a', 'prepare', 'pk', 0], ['co', 'b', 'prepare', 'pk', 0]] },
      { cap: 'Each shard writes the change durably, locks the rows, and votes yes.', send: [['a', 'co', 'yes', 'ok', 0], ['b', 'co', 'yes', 'ok', 0]], set: { a: 'Shard A\nprepared, rows locked', b: 'Shard B\nprepared, rows locked' }, tone: { a: 'amber', b: 'amber' } },
      { cap: 'The coordinator writes COMMIT to its own log. This is the point of no return.', set: { co: 'Coordinator\nlog: COMMIT' }, hl: ['co'] },
      { cap: 'Phase 2: commit on every shard, and the locks are released.', send: [['co', 'a', 'commit', 'ok', 0], ['co', 'b', 'commit', 'ok', 0]], set: { a: 'Shard A\ncommitted', b: 'Shard B\ncommitted' }, tone: { a: 'green', b: 'green' } },
      { cap: 'The weak spot: had the coordinator crashed between steps 3 and 4, both shards would hold their locks and wait for it to recover.', tone: { co: 'red' }, hl: ['co'] },
    ],
  },
  {
    id: 'l27', lec: 27, step: 2, title: 'Consistent hashing: adding a server moves few keys', h: 310,
    nodes: { ring: { x: 340, y: 155, kind: 'ring', w: 230, h: 230, label: '' },
      ...ring(340, 155, 115, [
        ['A', 30, { kind: 'circle', w: 46, h: 46, label: 'A', tone: 'blue' }], ['B', 150, { kind: 'circle', w: 46, h: 46, label: 'B', tone: 'green' }],
        ['C', 270, { kind: 'circle', w: 46, h: 46, label: 'C', tone: 'amber' }], ['D', 320, { kind: 'circle', w: 46, h: 46, label: 'D', tone: 'red', hidden: true }],
        ['k1', 75, { kind: 'circle', w: 30, h: 30, label: 'k1' }], ['k2', 200, { kind: 'circle', w: 30, h: 30, label: 'k2' }],
        ['k3', 300, { kind: 'circle', w: 30, h: 30, label: 'k3' }], ['k4', 345, { kind: 'circle', w: 30, h: 30, label: 'k4' }],
      ]),
      note: txt(600, 155, 'clockwise →', { tone: 'gray' }) },
    frames: [
      { cap: 'Servers and keys are hashed onto the same ring.' },
      { cap: 'Each key belongs to the next server clockwise: k1 → B, k2 → C, k3 and k4 → A.', send: [['k1', 'B', '', 'green', 0], ['k2', 'C', '', 'amber', 0], ['k3', 'A', '', 'blue', 0], ['k4', 'A', '', 'blue', 0]], tone: { k1: 'green', k2: 'amber', k3: 'blue', k4: 'blue' } },
      { cap: 'Add server D. Only k3, which sits between C and D, moves. With hash(key) % N, almost every key would move.', show: ['D'], send: [['k3', 'D', 'moves', 'red', 0]], tone: { k3: 'red' }, hl: ['D'] },
      { cap: 'Virtual nodes place each server at many points on the ring, so the load stays even as servers come and go.', hl: ['A', 'B', 'C', 'D'] },
    ],
  },
  {
    id: 'l29', lec: 29, step: 2, title: 'Raft leader election', h: 310,
    nodes: ring(340, 155, 115, [1, 2, 3, 4, 5].map((k, i) => [`s${k}`, i * 72, { kind: 'circle', w: 74, h: 74, label: `S${k}\nfollower` }])),
    frames: [
      { cap: 'All five nodes are followers. The leader has stopped sending heartbeats.' },
      { cap: 'S3\'s randomized election timeout fires first. It becomes a candidate for term 2 and votes for itself.', set: { s3: 'S3\ncandidate' }, tone: { s3: 'amber' }, hl: ['s3'] },
      { cap: 'It asks every other node for a vote.', send: ['s1', 's2', 's4', 's5'].map((s) => ['s3', s, 'vote? t2', 'amber', 0]) },
      { cap: 'Each node votes once per term, and only for a candidate whose log is at least as up to date. Three of five is a majority.', send: [['s1', 's3', '✓', 'ok', 0], ['s2', 's3', '✓', 'ok', 0], ['s4', 's3', '✓', 'ok', 0]] },
      { cap: 'S3 is the leader for term 2 and starts sending heartbeats, so no one else starts an election.', set: { s3: 'S3\nleader' }, tone: { s3: 'green' }, send: ['s1', 's2', 's4', 's5'].map((s) => ['s3', s, '♥', 'ok', 0]) },
    ],
  },
  {
    id: 'l30', lec: 30, step: 3, title: 'Raft write: commit on a majority',
    nodes: { cl: box(70, 150, 'Client', { w: 90 }), L: box(260, 150, 'Leader\nlog: 1 2', { w: 140, h: 56 }),
      f1: box(560, 40, 'F1  log: 1 2', { w: 150, h: 40 }), f2: box(560, 113, 'F2  log: 1 2', { w: 150, h: 40 }), f3: box(560, 186, 'F3  log: 1 2', { w: 150, h: 40 }), f4: box(560, 259, 'F4  log: 1 2', { w: 150, h: 40 }) },
    frames: [
      { cap: 'A client sends a write. The leader appends entry 3 to its log, not yet committed.', send: [['cl', 'L', 'x=7', 'pk', 0]], set: { L: 'Leader\nlog: 1 2 3*' } },
      { cap: 'The leader sends the entry to every follower.', send: ['f1', 'f2', 'f3', 'f4'].map((f) => ['L', f, 'entry 3', 'pk', 0]) },
      { cap: 'F1 and F2 append and acknowledge. F3 is slow and F4 is down.', send: [['f1', 'L', 'ack', 'ok', 0], ['f2', 'L', 'ack', 'ok', 0]], set: { f1: 'F1  log: 1 2 3', f2: 'F2  log: 1 2 3', f4: 'F4  down' }, tone: { f4: 'red', f3: 'amber' } },
      { cap: 'Leader plus two followers is 3 of 5, a majority. Entry 3 is committed and the client gets ok.', set: { L: 'Leader\nlog: 1 2 3 ✓' }, tone: { L: 'green' }, send: [['L', 'cl', 'ok', 'ok', 0]] },
      { cap: 'Stragglers catch up later. When F4 returns, the leader fills in the entries it missed.', send: [['L', 'f3', 'entry 3', 'pk', 0], ['L', 'f4', 'entries', 'pk', 0]], set: { f3: 'F3  log: 1 2 3', f4: 'F4  log: 1 2 3' }, tone: { f3: 'base', f4: 'base' } },
    ],
  },
  {
    id: 'l39', lec: 39, step: 2, title: 'MapReduce word count: map, shuffle, reduce', w: 700,
    nodes: { i1: list(80, 80, '"a b a"', { head: 'Chunk 1', w: 110, h: 44 }), i2: list(80, 225, '"b c a"', { head: 'Chunk 2', w: 110, h: 44 }),
      m1: box(255, 80, 'Map 1', { w: 150, h: 54 }), m2: box(255, 225, 'Map 2', { w: 150, h: 54 }),
      r1: box(465, 80, 'Reduce 1 (a)', { w: 140, h: 54 }), r2: box(465, 225, 'Reduce 2 (b, c)', { w: 140, h: 54 }), out: list(630, 152, '', { head: 'Output', w: 100, h: 80 }) },
    frames: [
      { cap: 'Each mapper reads the chunk stored on its own machine and emits (word, 1) pairs.', send: [['i1', 'm1', '', 'pk', 0], ['i2', 'm2', '', 'pk', 0]], set: { m1: 'Map 1\n(a,1)(b,1)(a,1)', m2: 'Map 2\n(b,1)(c,1)(a,1)' } },
      { cap: 'Shuffle: pairs are sorted and partitioned by key, so every "a" ends up at the same reducer.', send: [['m1', 'r1', 'a a', 'amber', 0], ['m2', 'r1', 'a', 'amber', 0], ['m1', 'r2', 'b', 'amber', 1], ['m2', 'r2', 'b c', 'amber', 1]] },
      { cap: 'Each reducer sums the values for its keys.', set: { r1: 'Reduce 1\na = 3', r2: 'Reduce 2\nb = 2, c = 1' }, hl: ['r1', 'r2'] },
      { cap: 'Results go back to distributed storage, ready to feed the next job.', send: [['r1', 'out', '', 'ok', 0], ['r2', 'out', '', 'ok', 0]], set: { out: 'a 3\nb 2\nc 1' }, tone: { out: 'green' } },
    ],
  },
  {
    id: 'l43', lec: 43, step: 2, title: 'Log-based broker: consumers track offsets',
    nodes: { pr: box(70, 150, 'Producer', { w: 100 }), log: list(320, 150, '[m1] [m2] [m3]', { head: 'Kafka partition (on disk)', w: 240, h: 44 }),
      ca: box(590, 70, 'Consumer A\noffset 0', { w: 140, h: 54 }), cb: box(590, 230, 'Consumer B\noffset 0', { w: 140, h: 54 }) },
    frames: [
      { cap: 'Producers append messages to the end of a partition log on disk.', send: [['pr', 'log', 'm4', 'pk', 0]], set: { log: '[m1] [m2] [m3] [m4]' } },
      { cap: 'Each consumer just tracks an offset. Consumer A reads quickly…', send: [['log', 'ca', 'm1–m4', 'ok', 0]], set: { ca: 'Consumer A\noffset 4' } },
      { cap: '…Consumer B reads slowly. Reading does not delete anything, so both see every message, in order.', send: [['log', 'cb', 'm1', 'ok', 0]], set: { cb: 'Consumer B\noffset 1' } },
      { cap: 'A consumer that crashes restarts from its last offset and replays. RabbitMQ instead deletes a message once it is acknowledged.', hl: ['cb'] },
    ],
  },
  {
    id: 'l51', lec: 51, step: 1, title: 'Cache-aside: miss, fill, hit',
    nodes: { app: box(100, 150, 'App server', { w: 130 }), ca: box(420, 70, 'Cache (RAM)', { w: 170, h: 56 }), db: db(420, 225, 'Database') },
    frames: [
      { cap: 'Read user 42: check the cache first. It is a miss.', send: [['app', 'ca', 'get 42', 'pk', 0], ['ca', 'app', 'miss', 'red', 1]] },
      { cap: 'Go to the database (slow), then put the result into the cache.', send: [['app', 'db', 'query 42', 'pk', 0], ['db', 'app', 'row', 'ok', 1], ['app', 'ca', 'set 42', 'pk', 2]], set: { ca: 'Cache (RAM)\nuser 42' } },
      { cap: 'The next read of user 42 is a hit, served from RAM in well under a millisecond.', send: [['app', 'ca', 'get 42', 'pk', 0], ['ca', 'app', 'hit', 'ok', 1]], tone: { ca: 'green' } },
      { cap: 'The cost: RAM is limited, and the cached copy can go stale when the database changes.', tone: { ca: 'amber' } },
    ],
  },
  {
    id: 'l52', lec: 52, step: 3, title: 'Write-through vs. write-back',
    nodes: { cl: box(90, 150, 'App', { w: 90 }), ca: box(400, 70, 'Cache', { w: 170, h: 56 }), db: db(400, 230, 'Database') },
    frames: [
      { cap: 'Write-through: write the cache, which writes the database before replying. Consistent, but every write is slower.', send: [['cl', 'ca', 'x=5', 'pk', 0], ['ca', 'db', 'x=5', 'pk', 1], ['db', 'ca', 'ok', 'ok', 2], ['ca', 'cl', 'ok', 'ok', 3]] },
      { cap: 'Write-back: write only the cache and reply at once. Very fast.', send: [['cl', 'ca', 'y=9', 'pk', 0], ['ca', 'cl', 'ok', 'ok', 1]], set: { ca: 'Cache\ny=9 (dirty)' }, tone: { ca: 'amber' } },
      { cap: 'The risk: if the cache node dies now, y=9 is gone. The database never saw it.', hl: ['ca'], tone: { ca: 'red' } },
      { cap: 'Normally, dirty entries are flushed to the database later in batches.', send: [['ca', 'db', 'flush y=9', 'amber', 0]], set: { ca: 'Cache\ny=9' }, tone: { ca: 'base' } },
    ],
  },
  {
    id: 'l53', lec: 53, step: 2, title: 'LRU eviction',
    nodes: { rq: box(90, 150, 'Requests', { w: 110 }), c: list(360, 150, 'C   B   A', { head: 'Cache (capacity 3), MRU → LRU', w: 230, h: 44 }), ev: txt(600, 150, '') },
    frames: [
      { cap: 'Capacity 3. The most recently used item is on the left: C, B, A.' },
      { cap: 'Read A: a hit, so A moves to the front.', send: [['rq', 'c', 'get A', 'pk', 0]], set: { c: 'A   C   B' } },
      { cap: 'Insert D: the cache is full, so the least recently used item, B, is evicted.', send: [['rq', 'c', 'put D', 'pk', 0], ['c', 'ev', 'B', 'red', 1]], set: { c: 'D   A   C', ev: 'evicted: B' } },
      { cap: 'A hash map finds any item in O(1), and a doubly linked list moves it to the front in O(1).', hl: ['c'] },
    ],
  },
  {
    id: 'l55', lec: 55, step: 3, title: 'Pull CDN: first request misses, the rest hit',
    nodes: { u1: box(90, 75, 'User (Mumbai)', { w: 140 }), u2: box(90, 230, 'User (Pune)', { w: 140 }), ed: box(350, 150, 'Edge (Mumbai)\nempty', { w: 150, h: 56 }), or: box(590, 150, 'Origin (US)', { w: 130, tone: 'gray' }) },
    frames: [
      { cap: 'The first user requests a video. The nearby edge server does not have it: a cache miss.', send: [['u1', 'ed', 'GET video', 'pk', 0]], tone: { ed: 'amber' } },
      { cap: 'The edge pulls it from the distant origin once (~200 ms away) and keeps a copy.', send: [['ed', 'or', 'fetch', 'pk', 0], ['or', 'ed', 'video', 'ok', 1]], set: { ed: 'Edge (Mumbai)\nvideo cached' }, tone: { ed: 'base' } },
      { cap: 'It serves the video to the user.', send: [['ed', 'u1', 'video', 'ok', 0]] },
      { cap: 'The next nearby user is a cache hit at the edge, a few milliseconds away. The origin is not touched.', send: [['u2', 'ed', 'GET video', 'pk', 0], ['ed', 'u2', 'video', 'ok', 1]], tone: { ed: 'green' } },
    ],
  },
  {
    id: 'l57', lec: 57, step: 2, title: 'Load balancer routing and health checks',
    nodes: { c: box(70, 150, 'Requests', { w: 100 }), lb: box(250, 150, 'Load\nbalancer', { w: 110, h: 56 }),
      s1: box(540, 60, 'Server 1: 0 conns', { w: 180 }), s2: box(540, 150, 'Server 2: 0 conns', { w: 180 }), s3: box(540, 240, 'Server 3: 0 conns', { w: 180 }) },
    links: [['c', 'lb']],
    frames: [
      { cap: 'Round robin: requests go to servers 1, 2 and 3 in turn.', send: [['lb', 's1', 'r1', 'pk', 0], ['lb', 's2', 'r2', 'pk', 1], ['lb', 's3', 'r3', 'pk', 2]], set: { s1: 'Server 1: 1 conn', s2: 'Server 2: 1 conn', s3: 'Server 3: 1 conn' } },
      { cap: 'Requests are not all equal. Server 1 is now stuck with long-running work.', set: { s1: 'Server 1: 5 conns' }, tone: { s1: 'amber' } },
      { cap: 'Least connections: the next requests go to the least busy servers instead.', send: [['lb', 's2', 'r4', 'pk', 0], ['lb', 's3', 'r5', 'pk', 1]], set: { s2: 'Server 2: 2 conns', s3: 'Server 3: 2 conns' } },
      { cap: 'Health checks: Server 3 stops answering, so the balancer takes it out of rotation.', send: [['lb', 's3', 'ping ✕', 'red', 0]], set: { s3: 'Server 3: unhealthy' }, tone: { s3: 'red' } },
    ],
  },
  {
    id: 'l58', lec: 58, step: 2, title: 'TCP handshake and retransmission vs. UDP',
    nodes: { c: box(110, 150, 'Client', { w: 110, h: 60 }), s: box(570, 150, 'Server', { w: 110, h: 60 }) },
    links: [['c', 's', 'dash nohead']],
    frames: [
      { cap: 'TCP opens a connection with a three-way handshake.', send: [['c', 's', 'SYN', 'pk', 0], ['s', 'c', 'SYN-ACK', 'pk', 1], ['c', 's', 'ACK', 'pk', 2]], tone: { c: 'blue', s: 'blue' } },
      { cap: 'Data is numbered and acknowledged. Segment 2 is lost on the way.', send: [['c', 's', 'seq 1', 'pk', 0], ['s', 'c', 'ack 1', 'ok', 1], ['c', 's', 'seq 2 ✕', 'red', 2]] },
      { cap: 'No ack arrives, so the sender times out and resends. Reliable and in order, at the cost of extra round trips.', send: [['c', 's', 'seq 2 (retry)', 'amber', 0], ['s', 'c', 'ack 2', 'ok', 1]] },
      { cap: 'UDP: no handshake, acks or retries. Just send. Lost packets stay lost, which is fine for live video and games.', tone: { c: 'base', s: 'base' }, send: [['c', 's', 'pkt', 'pk', 0], ['c', 's', 'pkt', 'pk', 1], ['c', 's', 'pkt ✕', 'red', 2], ['c', 's', 'pkt', 'pk', 3]] },
    ],
  },
  {
    id: 'l59', lec: 59, step: 3, title: 'Long polling vs. WebSockets',
    nodes: { c: box(110, 150, 'Client', { w: 110, h: 60 }), s: box(570, 150, 'Server', { w: 110, h: 60 }) },
    frames: [
      { cap: 'Long polling: the client asks "anything new?" and the server holds the request open until there is.', send: [['c', 's', 'GET /updates', 'pk', 0]], hl: ['s'] },
      { cap: 'A message arrives, so the server answers. The client immediately sends a new request, with full HTTP overhead each time.', send: [['s', 'c', 'msg 1', 'ok', 0], ['c', 's', 'GET /updates', 'pk', 1]] },
      { cap: 'WebSocket: one HTTP handshake upgrades the connection…', send: [['c', 's', 'Upgrade', 'pk', 0], ['s', 'c', '101 Switching', 'ok', 1]], link: [['c', 's', 'thick nohead']], tone: { c: 'blue', s: 'blue' } },
      { cap: '…then both sides push messages at any time over the same open connection.', send: [['s', 'c', 'msg', 'ok', 0], ['c', 's', 'msg', 'pk', 1], ['s', 'c', 'msg', 'ok', 2]] },
      { cap: 'Server-sent events sit in between: one long-lived HTTP response that streams server-to-client only.', send: [['s', 'c', 'event', 'amber', 0], ['s', 'c', 'event', 'amber', 1]], tone: { c: 'amber', s: 'amber' } },
    ],
  },
  {
    id: 'l46', lec: 46, step: 1, title: 'Building and querying an inverted index',
    nodes: { d1: list(105, 85, '"red apple"', { head: 'Doc 1', w: 150, h: 44 }), d2: list(105, 215, '"green apple"', { head: 'Doc 2', w: 150, h: 44 }),
      idx: list(390, 150, '', { head: 'Inverted index', w: 190, h: 100 }), q: box(610, 150, 'Search', { w: 100, hidden: true }) },
    frames: [
      { cap: 'Split each document into words (tokens).', hl: ['d1', 'd2'] },
      { cap: 'Map each word to the documents that contain it.', send: [['d1', 'idx', 'red, apple', 'pk', 0], ['d2', 'idx', 'green, apple', 'pk', 1]], set: { idx: 'apple → 1, 2\ngreen → 2\nred   → 1' } },
      { cap: 'Search "apple": a single lookup returns docs 1 and 2, without scanning every document.', show: ['q'], send: [['q', 'idx', 'apple', 'pk', 0], ['idx', 'q', 'docs 1, 2', 'ok', 1]], hl: ['idx'] },
      { cap: 'Keeping the terms sorted also makes prefix search ("app*") a quick range scan.', tone: { idx: 'green' } },
    ],
  },
];
