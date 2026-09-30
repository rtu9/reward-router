# Scalability and free-tier strategy

The architecture should minimize fixed infrastructure and idle work: stateless Next.js instances, one Cosmos container where transactional boundaries allow it, partition-aware queries, bounded reconciliation batches, no aggressive polling, cached/static public content where safe, and event/report processing that is idempotent and resumable.

Free-tier usage is an optimization target, not a correctness dependency. Monitor Cosmos RU/storage, function invocations/runtime, bandwidth, build minutes, and artifact usage. Artifact retention is one day. Before a free limit is approached, optimize measured hotspots and evaluate lower-cost providers before changing the user's reward-share policy.
