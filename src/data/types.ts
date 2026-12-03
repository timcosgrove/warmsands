export type Unit = 'F' | 'C';
export type Rate = number | 'AFAP';
export interface Segment { rate: Rate; target: number; holdMinutes: number }
export interface Schedule { name: string; unit: Unit; segments: Segment[] }
export interface Firing { id: number; date: string; startTime: string | null; kiln: string; schedule: Schedule; notes: string }
export interface FiringSummary { id: number; date: string; startTime: string | null; kiln: string; scheduleName: string; pieceCount: number }
export interface Piece { id: number; description: string; glass: string[] }
export interface PieceSummary { id: number; description: string; firstFiringDate: string | null; lastFiringDate: string | null }
export interface LoadEntry { id: number; pieceId: number; firingId: number; mold: string; goal: string; results: string }
export interface FiringLoadEntry extends LoadEntry { pieceDescription: string }
export interface PieceHistoryEntry extends LoadEntry { firingDate: string; scheduleName: string; kiln: string }
