export type GameState = 'Lobby' | 'Round1' | 'Round2' | 'Round3' | 'GameOver';
export interface Player { id: string; name: string; icon: string; x: number; y: number; score: number; eliminated: boolean; }
export interface Item { id: string; type: 'seed' | 'hazard' | 'sun'; x: number; y: number; value: number; }
export interface SyncState { state: GameState; timer: number; players: Record<string, Player>; items: Item[]; sunActive: boolean; }
