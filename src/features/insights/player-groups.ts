// The lines the Players tab filters by. A plain module, so both the server cards and the client
// filter can import it (a "use client" file's exports reach the server only as references).

export const PLAYER_GROUPS = ["keeper", "defence", "midfield", "attack"] as const;
export type PlayerGroup = (typeof PLAYER_GROUPS)[number];
