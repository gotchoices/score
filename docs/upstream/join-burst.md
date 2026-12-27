# DRAFT for gotchoices/optimystic (not filed)

**Title:** db-p2p: a pend refused as stale by other members is thrown, so db-core waits 3.5 to 14 s and resends it unchanged; seven parties joining one strand together take over 90 s (Node repro)

**Packages:** `@optimystic/db-p2p` and `db-core` 1.36.0 under `@serfab/cadre-core` 3.0.2. Also seen on 1.35.0.

When several parties join one closed strand at the same moment, each writes its own `Strand.Member` row. The writes collide, as expected, but a loser is slow to try again. It is refused within milliseconds, and then waits as if nobody had answered.

From one joiner's log:

```
27:43.268 coordinator-repo:pend-error  … (1/2 rejected): stale revision: block … at rev 2, requested rev 2
27:43.270 batch-coordinator retry excluded=1 waitMs=3500  outstandingMs=14
27:46.801 batch-coordinator retry excluded=2 waitMs=7000  outstandingMs=19
27:53.807 batch-coordinator retry excluded=3 waitMs=14000 outstandingMs=4
28:18.450 trx:phases … pend=35270ms (failed)
28:22.201 trx:phases … pend=40ms commit=43ms          <- after rebasing
```

## Cause

- `classifyStaleRejection` (`coordinator-repo.ts`) returns a stale refusal as a `StaleFailure` only if the coordinator's own storage already shows the newer revision. A newcomer coordinating its own write is usually behind the members that refused it, so the refusal is thrown.
- `processBatches` (db-core `batch-coordinator.ts`) treats any throw as a request that went unanswered. It waits one link round trip, doubling each time, and sends the same outdated pend to other coordinators.

The NOTE at the end of `classifyStaleRejection` describes this window and says it was closed for `held` refusals with a signed vote. Stale refusals still have it.

## Repro

[join-burst.mjs](join-burst.mjs) needs only published packages. One relay, eight processes, no app code, a one-table schema.

| Loopback, seven joining at once | Joined within 90 s |
|---|---|
| 1.36.0 | 6 of 7, after 1 to 62 s |
| 1.36.0, `ROOMY=1` | 4 of 7 |
| 1.35.0, `ROOMY=1`, 2 runs | 2 of 7, 2 of 7 |
| 1.35.0, `ROOMY=1`, with the experiment below, 3 runs | 7 of 7 (53 s), 7 of 7 (43 s), 5 of 7 |

`ROOMY=1` raises libp2p's limit of 5 new connections per second from one host. Without it, some first connections are reset, because everybody behind one relay counts as one host. A joiner whose first connection to the founder is reset can then sit in `awaiting-member` for 15 to 60 s. That may deserve an issue of its own.

With one joiner, or joiners 5 s apart, the first five each finish in about a second.

## Suggested fix

Carry a member's stale refusal as signed evidence, as `held` votes do, and return it as a retryable conflict so that the writer rebases at once.

The experiment tested the idea by matching the reject text, just before the final `throw error` in `pendMany`. It is not a proposed patch, since that text must not steer control flow:

```js
if (error instanceof ValidatorRejectionError && /stale revision/.test(error.message))
  return { success: false, conflict: true, reason: error.message };
```

It helps but is not enough. In a traced run the remaining waits were still 3.5 to 7 s after answers that took under a second. Most refusals by then were `Pend blocks held`, as the newcomers kept blocking one another.
