import type { TableName } from './types';

export interface RpcRequest {
  id: number;
  module: string;
  fn: string;
  args: unknown[];
}

export type RpcReply =
  | { id: number; ok: true; result: unknown; tables: TableName[] }
  | { id: number; ok: false; error: string; tables: TableName[] };

export type WorkerStatus = { type: 'ready' } | { type: 'init-error'; error: string };

export type WorkerMessage = RpcReply | WorkerStatus;
