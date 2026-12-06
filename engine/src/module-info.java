/**
 * The Farm Bots engine. Only {@code farmbots.api} is exported, so player code compiled against
 * this module cannot reach engine internals (AGENTS.md §5.3, sealed module).
 */
module farmbots {
    exports farmbots.api;
}
